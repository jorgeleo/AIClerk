import { Query, type Node as SyntaxNode, type Parser, type Tree } from 'web-tree-sitter';

export interface RewriteOperation {
  pat: string;
  out: string;
}

export interface CompiledPattern {
  operation: RewriteOperation;
  root: SyntaxNode;
  tree: Tree;
  query: Query;
}

export interface StructuralMatch {
  start: number;
  end: number;
  line: number;
  column: number;
  captures: ReadonlyMap<string, string>;
  parent?: { type: string; start: number; end: number; namedChildren: number };
}

const SINGLE_PREFIX = 'ASTEDIT_META_';
const MULTI_PREFIX = 'ASTEDIT_MULTI_';
const WRAPPERS = new Set(['program', 'source_file', 'module', 'expression_statement']);

export function compilePattern(parser: Parser, operation: RewriteOperation): CompiledPattern {
  const source = replaceMetavariables(operation.pat);
  for (const candidate of patternContexts(source)) {
    parser.reset();
    const tree = parser.parse(candidate);
    const exact = tree ? findExactNode(tree.rootNode, source) : null;
    if (tree && !tree.rootNode.hasError && exact) {
      const query = new Query(parser.language!, `(${exact.type}) @ASTEDIT_ROOT`);
      return { operation, root: exact, tree, query };
    }
    tree?.delete();
  }
  throw new Error(`Pattern does not parse: ${operation.pat}`);
}

function replaceMetavariables(pattern: string): string {
  return pattern.replace(/\$\$\$([A-Z_][A-Z0-9_]*)?/g, (_all, name) =>
    `${MULTI_PREFIX}${name ?? 'WILDCARD'}`)
    .replace(/\$([A-Z_][A-Z0-9_]*|_)/g, (_all, name) =>
      `${SINGLE_PREFIX}${name === '_' ? 'WILDCARD' : name}`);
}

function unwrapPattern(root: SyntaxNode): SyntaxNode {
  let current = root;
  while (WRAPPERS.has(current.type) && current.namedChildren.length === 1) {
    current = current.namedChildren[0];
  }
  return current;
}

function patternContexts(source: string): string[] {
  return [source, `function __astedit__() { ${source}; }`,
    `fn __astedit__() { ${source}; }`, `def __astedit__():\n    ${source}`,
    `package astedit\nfunc __astedit__() { ${source} }`,
    `class AstEdit { void edit() { ${source}; } }`];
}

function findExactNode(root: SyntaxNode, source: string): SyntaxNode | null {
  if (root.text === source) return unwrapPattern(root);
  for (const child of root.namedChildren) {
    const found = findExactNode(child, source);
    if (found) return found;
  }
  return null;
}

export function findMatches(root: SyntaxNode, pattern: CompiledPattern): StructuralMatch[] {
  const matches: StructuralMatch[] = [];
  for (const queryMatch of pattern.query.matches(root)) {
    const candidate = queryMatch.captures.find((capture) => capture.name === 'ASTEDIT_ROOT')?.node;
    if (!candidate) continue;
    const captures = new Map<string, string>();
    if (matchNode(pattern.root, candidate, captures)) {
      matches.push(toStructuralMatch(candidate, captures));
    }
  }
  return matches;
}

function matchNode(
  pattern: SyntaxNode,
  source: SyntaxNode,
  captures: Map<string, string>,
): boolean {
  const variable = singleVariable(pattern);
  if (variable) return source.isNamed && bindCapture(captures, variable, source.text);
  if (pattern.type !== source.type) return false;
  const patternChildren = meaningfulChildren(pattern);
  const sourceChildren = meaningfulChildren(source);
  if (patternChildren.length === 0) return pattern.text === source.text;
  return matchChildren(patternChildren, sourceChildren, 0, 0, captures);
}

function matchChildren(
  patterns: SyntaxNode[],
  sources: SyntaxNode[],
  patternIndex: number,
  sourceIndex: number,
  captures: Map<string, string>,
): boolean {
  if (patternIndex === patterns.length) return sourceIndex === sources.length;
  const variable = multiVariable(patterns[patternIndex]);
  if (variable) return matchVariadic(patterns, sources, patternIndex, sourceIndex, captures, variable);
  if (sourceIndex === sources.length) return false;
  const next = new Map(captures);
  if (!matchNode(patterns[patternIndex], sources[sourceIndex], next)) return false;
  if (!matchChildren(patterns, sources, patternIndex + 1, sourceIndex + 1, next)) return false;
  copyCaptures(next, captures);
  return true;
}

function matchVariadic(
  patterns: SyntaxNode[],
  sources: SyntaxNode[],
  patternIndex: number,
  sourceIndex: number,
  captures: Map<string, string>,
  variable: string,
): boolean {
  for (let end = sourceIndex; end <= sources.length; end += 1) {
    const next = new Map(captures);
    if (!bindCapture(next, variable, sequenceText(sources, sourceIndex, end))) continue;
    if (!matchChildren(patterns, sources, patternIndex + 1, end, next)) continue;
    copyCaptures(next, captures);
    return true;
  }
  return false;
}

function meaningfulChildren(node: SyntaxNode): SyntaxNode[] {
  return node.children.filter((child) => !child.isExtra);
}

function singleVariable(node: SyntaxNode): string | null {
  if (node.children.length > 0 || !node.text.startsWith(SINGLE_PREFIX)) return null;
  return node.text.slice(SINGLE_PREFIX.length);
}

function multiVariable(node: SyntaxNode): string | null {
  if (node.children.length > 0 || !node.text.startsWith(MULTI_PREFIX)) return null;
  return node.text.slice(MULTI_PREFIX.length);
}

function bindCapture(captures: Map<string, string>, name: string, text: string): boolean {
  if (name === 'WILDCARD') return true;
  const previous = captures.get(name);
  if (previous !== undefined) return previous === text;
  captures.set(name, text);
  return true;
}

function sequenceText(nodes: SyntaxNode[], start: number, end: number): string {
  if (start === end) return '';
  const first = nodes[start];
  const last = nodes[end - 1];
  const rootText = first.tree.rootNode.text;
  return rootText.slice(first.startIndex, last.endIndex);
}

function copyCaptures(from: Map<string, string>, to: Map<string, string>): void {
  to.clear();
  for (const [name, value] of from) to.set(name, value);
}

function toStructuralMatch(node: SyntaxNode, captures: Map<string, string>): StructuralMatch {
  const parent = node.parent;
  return {
    start: node.startIndex,
    end: node.endIndex,
    line: node.startPosition.row + 1,
    column: node.startPosition.column + 1,
    captures,
    parent: parent ? {
      type: parent.type,
      start: parent.startIndex,
      end: parent.endIndex,
      namedChildren: parent.namedChildCount,
    } : undefined,
  };
}

export function substitute(template: string, captures: ReadonlyMap<string, string>): string {
  return template.replace(/\$\$\$([A-Z_][A-Z0-9_]*|_)?|\$([A-Z_][A-Z0-9_]*|_)/g,
    (_all, multi, single) => captures.get(multi ?? single) ?? '');
}
