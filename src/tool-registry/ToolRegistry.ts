// Task A3: ToolRegistry — facade combining file ops + shell commands
import * as path from 'node:path';
import { readFileSafe, writeFileSafe, appendFile } from './FileManager.js';
import { runCommand, getGitStatus } from './ShellExecutor.js';

/** Validate that a file path stays under the workspace root. */
function validatePath(workspaceRoot: string, filePath: string): void {
  const resolved = path.resolve(workspaceRoot, filePath);
  if (!resolved.startsWith(workspaceRoot + '/') && resolved !== workspaceRoot) {
    throw new Error(`path outside workspace: ${filePath}`);
  }
}

/** Unified tool registry for agent operations. */
/** Optional browser automation config for ToolRegistry. */
export interface BrowserConfig {
  enableBrowser?: boolean;
}

export class ToolRegistry {
  private readonly _root: string;
  private readonly _browserEnabled: boolean;

  constructor(workspaceRoot: string, browserConfig?: BrowserConfig) {
    this._root = path.resolve(workspaceRoot);
    this._browserEnabled = !!browserConfig?.enableBrowser;
  }

  /** Read a file (validates path is under workspace root). */
  async readFile(filePath: string): Promise<string> {
    validatePath(this._root, filePath);
    return readFileSafe(path.resolve(this._root, filePath));
  }

  /** Write a file atomically (validates path is under workspace root). */
  async writeFile(filePath: string, content: string): Promise<void> {
    validatePath(this._root, filePath);
    return writeFileSafe(path.resolve(this._root, filePath), content);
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

  // --- Browser Automation Tools (optional, gated by enableBrowser) ---

  async navigateUrl(url: string): Promise<void> {
    this._assertBrowserEnabled('navigateUrl');
    console.warn('[aiclerk] navigateUrl not yet implemented — placeholder stub');
  }

  async clickElement(selector: string): Promise<void> {
    this._assertBrowserEnabled('clickElement');
    console.warn('[aiclerk] clickElement not yet implemented — placeholder stub');
  }

  async fillInput(selector: string, value: string): Promise<void> {
    this._assertBrowserEnabled('fillInput');
    console.warn('[aiclerk] fillInput not yet implemented — placeholder stub');
  }

  async evaluateScript(expression: string): Promise<unknown> {
    this._assertBrowserEnabled('evaluateScript');
    console.warn('[aiclerk] evaluateScript not yet implemented — placeholder stub');
    return undefined;
  }

  private _assertBrowserEnabled(method: string): void {
    if (!this._browserEnabled) {
      throw new Error(
        `Browser tools disabled (${method}). Enable via agent.enableBrowser config.`
      );
    }
  }
}
