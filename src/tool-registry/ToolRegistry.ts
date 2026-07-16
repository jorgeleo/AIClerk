// Task A3: ToolRegistry — facade combining file ops + shell commands + browser
import * as path from 'node:path';
import { readFileSafe, writeFileSafe, appendFile } from './FileManager.js';
import { runCommand, getGitStatus } from './ShellExecutor.js';
import {
  applyEdits,
  computeFileHash,
  formatReadOutput,
  mapEditsOntoLive,
  parseEditBody,
  parseEditContent,
  SnapshotStore,
  type HashSection,
  type EditOperation,
} from '../hashline/HashlineEngine.js';
import {
  AstEditEngine,
  type AstEditOptions,
  type AstEditResult,
} from '../ast-edit/AstEditEngine.js';
import type { RewriteOperation } from '../ast-edit/PatternMatcher.js';

/** Validate that a file path stays under the workspace root. */
function validatePath(workspaceRoot: string, filePath: string): void {
  const resolved = path.resolve(workspaceRoot, filePath);
  if (!resolved.startsWith(workspaceRoot + '/') && resolved !== workspaceRoot) {
    throw new Error(`path outside workspace: ${filePath}`);
  }
}

interface PendingHashlineWrite {
  filePath: string;
  content: string;
  recovered: boolean;
}

function hashMismatch(filePath: string, expected: string, actual: string): string {
  return `Edit failed for ${filePath}: content hash mismatch\n`
    + `Expected: ${expected}  Got: ${actual}\n`
    + 'Please re-read the file using `read` before editing.';
}

/** Unified tool registry for agent operations. */
export interface ToolRegistryConfig {
  enableBrowser?: boolean;
  enableHashline?: boolean;
}

export type BrowserConfig = ToolRegistryConfig;

export interface AstEditToolInput extends AstEditOptions {
  ops: RewriteOperation[];
  paths: string[];
}

import type { BrowserEngine as EngineType, BrowserAction, BrowserEngineCallbacks } from './BrowserEngine';

export class ToolRegistry {
  private readonly _root: string;
  private readonly _browserEnabled: boolean;
  private readonly _hashlineEnabled: boolean;
  private readonly _snapshotStore = new SnapshotStore();
  private readonly _hashlinePaths = new Map<string, Set<string>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _engine: any = null;

  constructor(workspaceRoot: string, browserConfig?: ToolRegistryConfig) {
    this._root = path.resolve(workspaceRoot);
    this._browserEnabled = !!browserConfig?.enableBrowser;
    this._hashlineEnabled = !!browserConfig?.enableHashline;

    if (this._browserEnabled && typeof require !== 'undefined') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
        const { createBrowserEngine } = require('./BrowserEngine');
        this._engine = createBrowserEngine(browserConfig, {});
      } catch (_err) { /* BrowserEngine not available — fall through to stub. */ }
    }
  }

  /** Read a file (validates path is under workspace root). */
  async readFile(filePath: string): Promise<string> {
    validatePath(this._root, filePath);
    const text = await readFileSafe(path.resolve(this._root, filePath));
    if (!this._hashlineEnabled) return text;
    this._snapshotStore.record(filePath, text);
    this._rememberHashlinePath(filePath);
    return formatReadOutput(filePath, text, this._root);
  }

  /** Write a file atomically (validates path is under workspace root). */
  async writeFile(filePath: string, content: string): Promise<void> {
    validatePath(this._root, filePath);
    return writeFileSafe(path.resolve(this._root, filePath), content);
  }

  /** Validate and apply one or more hashline edit sections. */
  async applyHashedEdit(patchContent: string): Promise<string> {
    if (!this._hashlineEnabled) throw new Error('Hashline mode is not enabled');
    const sections = parseEditBody(parseEditContent(patchContent));
    if (sections.length === 0) return 'Edit failed: no hashline sections found.';
    const writes: PendingHashlineWrite[] = [];
    for (const section of sections) {
      const prepared = await this._prepareHashedEdit(section);
      if (typeof prepared === 'string') return prepared;
      writes.push(prepared);
    }
    for (const write of writes) await this._commitHashedEdit(write);
    return writes.some((write) => write.recovered)
      ? 'Edit applied successfully (recovered from stale anchor).'
      : 'Edit applied successfully.';
  }

  private async _prepareHashedEdit(
    section: HashSection & { operations: EditOperation[] },
  ): Promise<PendingHashlineWrite | string> {
    const filePath = this._resolveHashlinePath(section);
    if (!filePath) return `Edit failed for ${section.filePath}: path is ambiguous.`;
    validatePath(this._root, filePath);
    const current = await readFileSafe(path.resolve(this._root, filePath));
    const actualHash = computeFileHash(current);
    if (section.operations.length === 0) return `Edit failed for ${filePath}: no valid commands.`;
    if (actualHash === section.fileHash) {
      return this._makeWrite(filePath, current, section.operations, false);
    }
    const snapshot = this._snapshotStore.byHash(filePath, section.fileHash);
    if (!snapshot) return hashMismatch(filePath, section.fileHash, actualHash);
    const recovery = mapEditsOntoLive(snapshot.text, current, section.operations);
    if (!recovery.success) return hashMismatch(filePath, section.fileHash, actualHash);
    return this._makeWrite(filePath, current, recovery.newEdits!, true);
  }

  private _rememberHashlinePath(filePath: string): void {
    const display = path.basename(filePath);
    const paths = this._hashlinePaths.get(display) ?? new Set<string>();
    paths.add(filePath);
    this._hashlinePaths.set(display, paths);
  }

  private _resolveHashlinePath(section: HashSection): string | null {
    const paths = this._hashlinePaths.get(section.filePath);
    if (!paths) return section.filePath;
    const matches = [...paths].filter((filePath) =>
      this._snapshotStore.byHash(filePath, section.fileHash) !== null);
    return matches.length === 1 ? matches[0] : null;
  }

  private _makeWrite(
    filePath: string,
    current: string,
    operations: EditOperation[],
    recovered: boolean,
  ): PendingHashlineWrite {
    return { filePath, content: applyEdits(current, operations), recovered };
  }

  private async _commitHashedEdit(write: PendingHashlineWrite): Promise<void> {
    await writeFileSafe(path.resolve(this._root, write.filePath), write.content);
    this._snapshotStore.record(write.filePath, write.content);
  }

  /** Append to a file (validates path is under workspace root). */
  async appendFile(filePath: string, content: string): Promise<void> {
    validatePath(this._root, filePath);
    return appendFile(path.resolve(this._root, filePath), content);
  }

  /** Run a shell command (delegates to ShellExecutor with validation). */
  runCommand(cmd: string): Promise<{ exitCode: number; stdout: string; stderr: string }> {
    const cmdName = cmd.trim().split(/\s+/)[0];
    const allowedCmds = ['ls', 'cat', 'grep', 'find', 'git', 'npm', 'node'];
    if (!allowedCmds.includes(cmdName)) {
      throw new Error(`command not allowed: ${cmdName}`);
    }
    return runCommand(cmd);
  }

  /** Get current git status. */
  getGitStatus(): Promise<string> {
    return getGitStatus();
  }

  /** Preview structural edits by default; files change only with apply=true. */
  async astEdit(input: AstEditToolInput): Promise<string> {
    const engine = new AstEditEngine(this._root);
    const result = await engine.astEdit(input.ops, input.paths, input);
    return formatAstEditResult(result);
  }

  // --- Browser Automation Tools (optional, gated by enableBrowser) ---

  async navigateUrl(url: string): Promise<void> {
    this._assertBrowserEnabled('navigateUrl');
    if (this._engine?.navigateUrl) await this._engine.navigateUrl(url);
  }

  async clickElement(selector: string): Promise<void> {
    this._assertBrowserEnabled('clickElement');
    if (this._engine?.clickElement) await this._engine.clickElement(selector);
  }

  async fillInput(selector: string, value: string): Promise<void> {
    this._assertBrowserEnabled('fillInput');
    if (this._engine?.fillInput) await this._engine.fillInput(selector, value);
  }

  async evaluateScript(expression: string): Promise<unknown> {
    this._assertBrowserEnabled('evaluateScript');
    return this._engine?.evaluateScript ? this._engine.evaluateScript(expression) : undefined;
  }

  private _assertBrowserEnabled(method: string): void {
    if (!this._browserEnabled) {
      throw new Error(
        `Browser tools disabled (${method}). Enable via agent.enableBrowser config.`
      );
    }
  }
}

function formatAstEditResult(result: AstEditResult): string {
  const action = result.applied ? 'Applied' : 'Preview';
  const summary = `${action}: ${plural(result.totalReplacements, 'replacement')}`
    + ` in ${plural(result.filesTouched, 'file')}.`;
  const changes = result.changes.map(formatAstEditChange);
  const errors = result.parseErrors.map((error) => `Parse issue: ${error.path} — ${error.message}`);
  return [summary, ...changes, ...errors].join('\n');
}

function formatAstEditChange(change: AstEditResult['changes'][number]): string {
  return `${change.path}:${change.line}:${change.column}`
    + `\n- ${oneLine(change.before)}\n+ ${oneLine(change.after)}`;
}

function oneLine(text: string): string {
  return text.split(/\r?\n/, 1)[0].slice(0, 120);
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
