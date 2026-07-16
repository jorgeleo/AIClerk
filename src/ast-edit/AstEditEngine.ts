import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { Language, Parser, type Tree } from 'web-tree-sitter';
import { discoverFiles, filterByExtension } from './FileDiscoverer';
import {
  detectLanguage,
  getParserAssetPath,
  getRuntimeAssetPath,
  type LanguageDefinition,
} from './LanguageCatalog';
import {
  compilePattern,
  findMatches,
  substitute,
  type CompiledPattern,
  type RewriteOperation,
  type StructuralMatch,
} from './PatternMatcher';

export interface AstEditOptions {
  apply?: boolean;
  dryRun?: boolean;
  failOnParseError?: boolean;
  maxFiles?: number;
  glob?: string;
  extensions?: string[];
}

export interface AstEditChange {
  path: string;
  before: string;
  after: string;
  line: number;
  column: number;
}

export interface AstEditParseError {
  path: string;
  message: string;
}

export interface AstEditResult {
  changes: AstEditChange[];
  totalReplacements: number;
  filesTouched: number;
  filesSearched: number;
  applied: boolean;
  limitReached: boolean;
  parseErrors: AstEditParseError[];
}

interface TextEdit extends AstEditChange {
  start: number;
  end: number;
  replacement: string;
}

interface FilePlan {
  filePath: string;
  source: string;
  edits: TextEdit[];
}

type PatternCache = Map<string, CompiledPattern[]>;

class OverlapError extends Error {}

let runtimeReady: Promise<void> | undefined;
const languageCache = new Map<string, Promise<Language>>();

export class AstEditEngine {
  private readonly root: string;

  constructor(workspaceRoot: string) {
    this.root = path.resolve(workspaceRoot);
  }

  async astEdit(
    operations: RewriteOperation[],
    paths: string[],
    options: AstEditOptions = {},
  ): Promise<AstEditResult> {
    validateOperations(operations);
    const maxFiles = options.maxFiles ?? 1000;
    const files = await this.resolveFiles(paths, options, maxFiles);
    const { plans, errors, cache } = await this.planFiles(files, operations);
    try {
      if (options.failOnParseError && errors.length) throw parseFailure(errors);
      const applied = options.apply === true && options.dryRun !== true;
      if (applied) await writePlans(plans);
      return buildResult(plans, errors, files.length, applied, files.length >= maxFiles);
    } finally {
      disposePatterns(cache);
    }
  }

  private async resolveFiles(
    requested: string[],
    options: AstEditOptions,
    maxFiles: number,
  ): Promise<string[]> {
    if (!requested.length || requested.some((item) => !item.trim())) {
      throw new Error('AST Edit paths must not be empty');
    }
    const found: string[] = [];
    for (const item of requested) {
      const remaining = maxFiles - found.length;
      if (remaining <= 0) break;
      found.push(...await this.resolvePath(item, options.glob, remaining));
    }
    return [...new Set(filterByExtension(found, options.extensions))].sort().slice(0, maxFiles);
  }

  private async resolvePath(item: string, glob: string | undefined, limit: number): Promise<string[]> {
    if (hasGlob(item)) {
      this.assertInsideWorkspace(staticGlobBase(item));
      return discoverFiles(this.root, normalizeGlob(this.root, item), { maxFiles: limit });
    }
    const absolute = this.assertInsideWorkspace(item);
    const stat = await fs.stat(absolute).catch(() => null);
    if (!stat) throw new Error(`AST Edit path does not exist: ${item}`);
    if (stat.isFile()) return detectLanguage(absolute) ? [absolute] : [];
    if (stat.isDirectory()) return discoverFiles(absolute, glob ?? '**/*', { maxFiles: limit });
    return [];
  }

  private assertInsideWorkspace(filePath: string): string {
    const absolute = path.resolve(this.root, filePath);
    if (absolute !== this.root && !absolute.startsWith(`${this.root}${path.sep}`)) {
      throw new Error(`AST Edit path is outside workspace: ${filePath}`);
    }
    return absolute;
  }

  private async planFiles(
    files: string[],
    operations: RewriteOperation[],
  ): Promise<{ plans: FilePlan[]; errors: AstEditParseError[]; cache: PatternCache }> {
    const plans: FilePlan[] = [];
    const errors: AstEditParseError[] = [];
    const cache: PatternCache = new Map();
    for (const file of files) {
      const outcome = await this.planFile(file, operations, cache);
      if (outcome instanceof Error) errors.push({ path: relativePath(this.root, file), message: outcome.message });
      else if (outcome.edits.length) plans.push(outcome);
    }
    return { plans, errors: dedupeErrors(errors), cache };
  }

  private async planFile(
    filePath: string,
    operations: RewriteOperation[],
    cache: PatternCache,
  ): Promise<FilePlan | Error> {
    const definition = detectLanguage(filePath);
    if (!definition) return new Error('Unsupported language');
    let parser: Parser | undefined;
    let tree: Tree | undefined;
    try {
      const source = await fs.readFile(filePath, 'utf8');
      parser = await createParser(definition);
      tree = parser.parse(source) ?? undefined;
      if (!tree || tree.rootNode.hasError) return new Error('Source contains syntax errors');
      const patterns = getPatterns(cache, definition, parser, operations);
      const edits = createEdits(this.root, filePath, source, tree, patterns);
      assertNoOverlaps(edits, filePath);
      return { filePath, source, edits };
    } catch (error) {
      if (error instanceof OverlapError) throw error;
      return error instanceof Error ? error : new Error(String(error));
    } finally {
      tree?.delete();
      parser?.delete();
    }
  }
}

function validateOperations(operations: RewriteOperation[]): void {
  if (!operations.length) throw new Error('AST Edit requires at least one operation');
  const patterns = new Set<string>();
  for (const operation of operations) {
    if (!operation.pat.trim()) throw new Error('AST Edit pattern must not be empty');
    if (patterns.has(operation.pat)) throw new Error(`Duplicate AST Edit pattern: ${operation.pat}`);
    validateMetavariables(operation.pat);
    patterns.add(operation.pat);
  }
}

function validateMetavariables(pattern: string): void {
  for (const match of pattern.matchAll(/\${1,3}([A-Za-z_][A-Za-z0-9_]*)/g)) {
    if (match[1] !== '_' && match[1] !== match[1].toUpperCase()) {
      throw new Error(`Metavariable names must be uppercase: ${match[0]}`);
    }
  }
}

async function initializeRuntime(): Promise<void> {
  runtimeReady ??= Parser.init({ locateFile: () => getRuntimeAssetPath() });
  return runtimeReady;
}

async function createParser(definition: LanguageDefinition): Promise<Parser> {
  await initializeRuntime();
  let language = languageCache.get(definition.parser);
  if (!language) {
    language = Language.load(getParserAssetPath(definition));
    languageCache.set(definition.parser, language);
  }
  return new Parser().setLanguage(await language);
}

function getPatterns(
  cache: PatternCache,
  definition: LanguageDefinition,
  parser: Parser,
  operations: RewriteOperation[],
): CompiledPattern[] {
  const existing = cache.get(definition.parser);
  if (existing) return existing;
  const compiled = operations.map((operation) => compilePattern(parser, operation));
  cache.set(definition.parser, compiled);
  return compiled;
}

function createEdits(
  root: string,
  filePath: string,
  source: string,
  tree: Tree,
  patterns: CompiledPattern[],
): TextEdit[] {
  const edits: TextEdit[] = [];
  for (const pattern of patterns) {
    for (const match of findMatches(tree.rootNode, pattern)) {
      const edit = createEdit(root, filePath, source, match, pattern.operation);
      if (edit.before !== edit.replacement) edits.push(edit);
    }
  }
  return edits.sort((left, right) => left.start - right.start || left.end - right.end);
}

function createEdit(
  root: string,
  filePath: string,
  source: string,
  match: StructuralMatch,
  operation: RewriteOperation,
): TextEdit {
  const range = deletionRange(match, operation.out);
  const before = source.slice(range.start, range.end);
  const replacement = substitute(operation.out, match.captures);
  return { path: relativePath(root, filePath), before: preview(before), after: preview(replacement),
    line: match.line, column: match.column, start: range.start, end: range.end, replacement };
}

function deletionRange(match: StructuralMatch, output: string): { start: number; end: number } {
  const parent = match.parent;
  if (output === '' && parent?.type === 'expression_statement' && parent.namedChildren === 1) {
    return { start: parent.start, end: parent.end };
  }
  return { start: match.start, end: match.end };
}

function assertNoOverlaps(edits: TextEdit[], filePath: string): void {
  for (let index = 1; index < edits.length; index += 1) {
    if (edits[index].start < edits[index - 1].end) {
      throw new OverlapError(`Overlapping AST Edit matches in ${filePath}`);
    }
  }
}

async function writePlans(plans: FilePlan[]): Promise<void> {
  for (const plan of plans) {
    const content = applyEdits(plan.source, plan.edits);
    await atomicWrite(plan.filePath, content);
  }
}

function applyEdits(source: string, edits: TextEdit[]): string {
  let result = source;
  for (const edit of [...edits].sort((left, right) => right.start - left.start)) {
    result = result.slice(0, edit.start) + edit.replacement + result.slice(edit.end);
  }
  return result;
}

async function atomicWrite(filePath: string, content: string): Promise<void> {
  const temporary = `${filePath}.ast-edit-${process.pid}-${Date.now()}`;
  const mode = (await fs.stat(filePath)).mode;
  try {
    await fs.writeFile(temporary, content, { mode });
    await fs.rename(temporary, filePath);
  } catch (error) {
    await fs.rm(temporary, { force: true });
    throw error;
  }
}

function buildResult(
  plans: FilePlan[],
  parseErrors: AstEditParseError[],
  filesSearched: number,
  applied: boolean,
  limitReached: boolean,
): AstEditResult {
  const changes = plans.flatMap((plan) => plan.edits.map(toPublicChange));
  return { changes, totalReplacements: changes.length, filesTouched: plans.length,
    filesSearched, applied, limitReached, parseErrors };
}

function toPublicChange(edit: TextEdit): AstEditChange {
  return { path: edit.path, before: edit.before, after: edit.after,
    line: edit.line, column: edit.column };
}

function preview(text: string): string {
  return text.split(/\r?\n/).slice(0, 10).join('\n');
}

function relativePath(root: string, filePath: string): string {
  return path.relative(root, filePath).split(path.sep).join('/');
}

function hasGlob(value: string): boolean {
  return /[*?[]/.test(value);
}

function normalizeGlob(root: string, value: string): string {
  const absolute = path.isAbsolute(value) ? path.relative(root, value) : value;
  return absolute.replace(/^\.\//, '').split(path.sep).join('/');
}

function staticGlobBase(value: string): string {
  const firstGlob = value.search(/[*?[]/);
  const prefix = firstGlob < 0 ? value : value.slice(0, firstGlob);
  return path.dirname(prefix || '.');
}

function parseFailure(errors: AstEditParseError[]): Error {
  const paths = errors.map((error) => error.path).join(', ');
  return new Error(`AST Edit stopped because of parse errors: ${paths}`);
}

function dedupeErrors(errors: AstEditParseError[]): AstEditParseError[] {
  const unique = new Map(errors.map((error) => [`${error.path}:${error.message}`, error]));
  return [...unique.values()];
}

function disposePatterns(cache: PatternCache): void {
  for (const patterns of cache.values()) {
    for (const pattern of patterns) {
      pattern.query.delete();
      pattern.tree.delete();
    }
  }
}
