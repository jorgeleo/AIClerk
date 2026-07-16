import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { detectLanguage } from './LanguageCatalog';

export interface DiscoveryOptions {
  maxFiles?: number;
}

interface IgnoreRule {
  negated: boolean;
  directory: boolean;
  matcher: RegExp;
}

export async function discoverFiles(
  basePath: string,
  glob = '**/*',
  options: DiscoveryOptions = {},
): Promise<string[]> {
  const root = path.resolve(basePath);
  const rules = await readIgnoreRules(root);
  const matches: string[] = [];
  await visit(root, root, compileGlob(glob), rules, matches, options.maxFiles ?? 1000);
  return matches.sort();
}

async function visit(
  root: string,
  current: string,
  glob: RegExp,
  rules: IgnoreRule[],
  matches: string[],
  limit: number,
): Promise<void> {
  if (matches.length >= limit) return;
  const entries = await fs.readdir(current, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (matches.length >= limit) return;
    await visitEntry(root, current, entry, glob, rules, matches, limit);
  }
}

async function visitEntry(
  root: string,
  current: string,
  entry: import('node:fs').Dirent,
  glob: RegExp,
  rules: IgnoreRule[],
  matches: string[],
  limit: number,
): Promise<void> {
  const absolute = path.join(current, entry.name);
  const relative = path.relative(root, absolute).split(path.sep).join('/');
  if (shouldIgnore(relative, entry.isDirectory(), rules)) return;
  if (entry.isDirectory()) return visit(root, absolute, glob, rules, matches, limit);
  if (entry.isFile() && glob.test(relative) && detectLanguage(absolute)) matches.push(absolute);
}

async function readIgnoreRules(root: string): Promise<IgnoreRule[]> {
  try {
    const content = await fs.readFile(path.join(root, '.gitignore'), 'utf8');
    return content.split(/\r?\n/).map(parseIgnoreRule).filter(isIgnoreRule);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

function parseIgnoreRule(line: string): IgnoreRule | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  const negated = trimmed.startsWith('!');
  const pattern = negated ? trimmed.slice(1) : trimmed;
  const directory = pattern.endsWith('/');
  const withoutSlash = pattern.replace(/^\//, '').replace(/\/$/, '');
  return { negated, directory, matcher: compileIgnore(withoutSlash) };
}

function isIgnoreRule(rule: IgnoreRule | null): rule is IgnoreRule {
  return rule !== null;
}

function shouldIgnore(relative: string, directory: boolean, rules: IgnoreRule[]): boolean {
  if (relative === '.git' || relative.startsWith('.git/')) return true;
  if (relative === 'node_modules' || relative.startsWith('node_modules/')) return true;
  let ignored = false;
  for (const rule of rules) {
    if ((!rule.directory || directory) && rule.matcher.test(relative)) ignored = !rule.negated;
  }
  return ignored;
}

function compileIgnore(pattern: string): RegExp {
  const body = globBody(pattern);
  const prefix = pattern.includes('/') ? '^' : '(^|.*/)';
  return new RegExp(`${prefix}${body}(/.*)?$`);
}

function compileGlob(glob: string): RegExp {
  const normalized = glob.replace(/^\.\//, '').split(path.sep).join('/');
  return new RegExp(`^${globBody(normalized)}$`);
}

function globBody(pattern: string): string {
  let result = '';
  for (let index = 0; index < pattern.length; index += 1) {
    const next = pattern.slice(index);
    if (next.startsWith('**/')) { result += '(?:.*/)?'; index += 2; continue; }
    if (next.startsWith('**')) { result += '.*'; index += 1; continue; }
    if (pattern[index] === '*') { result += '[^/]*'; continue; }
    if (pattern[index] === '?') { result += '[^/]'; continue; }
    result += escapeRegex(pattern[index]);
  }
  return result;
}

function escapeRegex(character: string): string {
  return /[\\^$.*+?()[\]{}|]/.test(character) ? `\\${character}` : character;
}

export function filterByExtension(paths: string[], extensions?: string[]): string[] {
  if (!extensions?.length) return paths.filter((file) => detectLanguage(file));
  const allowed = new Set(extensions.map((extension) => extension.toLowerCase()));
  return paths.filter((file) => allowed.has(path.extname(file).toLowerCase()));
}
