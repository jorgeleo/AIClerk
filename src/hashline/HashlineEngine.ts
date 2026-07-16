/** Content hashes, snapshots, parsing, application, and stale-edit recovery. */

import * as nodePath from 'node:path';

const PRIME1 = 0x9e3779b1;
const PRIME2 = 0x85ebca77;
const PRIME3 = 0xc2b2ae3d;
const PRIME4 = 0x27d4eb2f;
const PRIME5 = 0x165667b1;

function rotateLeft(value: number, count: number): number {
  return ((value << count) | (value >>> (32 - count))) >>> 0;
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset]
    | (bytes[offset + 1] << 8)
    | (bytes[offset + 2] << 16)
    | (bytes[offset + 3] << 24)
  ) >>> 0;
}

function hashRound(accumulator: number, input: number): number {
  const added = (accumulator + Math.imul(input, PRIME2)) >>> 0;
  return Math.imul(rotateLeft(added, 13), PRIME1) >>> 0;
}

function hashLongInput(bytes: Uint8Array, seed: number): [number, number] {
  let first = (seed + PRIME1 + PRIME2) >>> 0;
  let second = (seed + PRIME2) >>> 0;
  let third = seed >>> 0;
  let fourth = (seed - PRIME1) >>> 0;
  let offset = 0;
  while (offset <= bytes.length - 16) {
    first = hashRound(first, readUint32(bytes, offset));
    second = hashRound(second, readUint32(bytes, offset + 4));
    third = hashRound(third, readUint32(bytes, offset + 8));
    fourth = hashRound(fourth, readUint32(bytes, offset + 12));
    offset += 16;
  }
  const hash = rotateLeft(first, 1) + rotateLeft(second, 7)
    + rotateLeft(third, 12) + rotateLeft(fourth, 18);
  return [hash >>> 0, offset];
}

function avalanche(hash: number): number {
  hash ^= hash >>> 15;
  hash = Math.imul(hash, PRIME2) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, PRIME3) >>> 0;
  return (hash ^ (hash >>> 16)) >>> 0;
}

function xxHash32(bytes: Uint8Array, seed = 0): number {
  let [hash, offset] = bytes.length >= 16
    ? hashLongInput(bytes, seed)
    : [(seed + PRIME5) >>> 0, 0];
  hash = (hash + bytes.length) >>> 0;
  while (offset <= bytes.length - 4) {
    hash = (hash + Math.imul(readUint32(bytes, offset), PRIME3)) >>> 0;
    hash = Math.imul(rotateLeft(hash, 17), PRIME4) >>> 0;
    offset += 4;
  }
  while (offset < bytes.length) {
    hash = (hash + Math.imul(bytes[offset], PRIME5)) >>> 0;
    hash = Math.imul(rotateLeft(hash, 11), PRIME1) >>> 0;
    offset += 1;
  }
  return avalanche(hash);
}

export function normalizeForHash(text: string): string {
  return text.replace(/[ \t\r]+(?=\n|$)/g, '');
}

export function computeFileHash(text: string): string {
  const bytes = new TextEncoder().encode(normalizeForHash(text));
  return (xxHash32(bytes) & 0xffff).toString(16).padStart(4, '0').toUpperCase();
}

export interface FileSnapshot {
  path: string;
  text: string;
  hash: string;
  recordedAt: number;
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export class SnapshotStore {
  private readonly snapshots = new Map<string, FileSnapshot[]>();
  private readonly accessOrder = new Map<string, number>();
  private accessCounter = 0;
  private bytes = 0;
  maxSizePerPath = 4;
  maxPathCount = 30;
  maxTotalBytes = 64_000;

  record(path: string, text: string): void {
    const versions = this.snapshots.get(path) ?? [];
    versions.push({ path, text, hash: computeFileHash(text), recordedAt: Date.now() });
    this.snapshots.set(path, versions);
    this.bytes += byteLength(text);
    this.touch(path);
    while (versions.length > this.maxSizePerPath) this.removeOldestVersion(path);
    this.evictIfNecessary();
  }

  byHash(path: string, hash: string): FileSnapshot | null {
    const versions = this.snapshots.get(path) ?? [];
    for (let index = versions.length - 1; index >= 0; index -= 1) {
      if (versions[index].hash !== hash.toUpperCase()) continue;
      this.touch(path);
      return versions[index];
    }
    return null;
  }

  byPath(path: string): FileSnapshot[] {
    return [...(this.snapshots.get(path) ?? [])].reverse();
  }

  clear(): void {
    this.snapshots.clear();
    this.accessOrder.clear();
    this.bytes = 0;
  }

  get size(): number {
    let count = 0;
    for (const versions of this.snapshots.values()) count += versions.length;
    return count;
  }

  get totalBytes(): number {
    return this.bytes;
  }

  get pathCount(): number {
    return this.snapshots.size;
  }

  private touch(path: string): void {
    this.accessCounter += 1;
    this.accessOrder.set(path, this.accessCounter);
  }

  private removeOldestVersion(path: string): void {
    const versions = this.snapshots.get(path);
    const removed = versions?.shift();
    if (removed) this.bytes -= byteLength(removed.text);
    if (versions?.length === 0) this.removePath(path);
  }

  private removePath(path: string): void {
    for (const snapshot of this.snapshots.get(path) ?? []) {
      this.bytes -= byteLength(snapshot.text);
    }
    this.snapshots.delete(path);
    this.accessOrder.delete(path);
  }

  private evictIfNecessary(): void {
    while (this.pathCount > this.maxPathCount || this.bytes > this.maxTotalBytes) {
      const oldest = [...this.accessOrder].sort((a, b) => a[1] - b[1])[0];
      if (!oldest) return;
      this.removePath(oldest[0]);
    }
  }
}

function displayPath(filePath: string, workspaceRoot?: string): string {
  const parts = filePath.replace(/\\/g, '/').split('/').filter(Boolean);
  if (workspaceRoot && nodePath.isAbsolute(filePath)) {
    const root = nodePath.resolve(workspaceRoot);
    const resolved = nodePath.resolve(filePath);
    const isInside = resolved === root || resolved.startsWith(`${root}${nodePath.sep}`);
    if (!isInside && parts.length > 2) return `.../${parts.slice(-2).join('/')}`;
  }
  return parts.at(-1) ?? filePath;
}

export function formatReadOutput(filePath: string, text: string, workspaceRoot?: string): string {
  const header = `[${displayPath(filePath, workspaceRoot)}#${computeFileHash(text)}]`;
  const numbered = text.split('\n').map((line, index) => `${index + 1}:${line}`);
  return [header, ...numbered].join('\n');
}

export type EditOperationType =
  | 'SWAP' | 'DEL' | 'INS_BEFORE' | 'INS_POST' | 'INS_HEAD' | 'INS_TAIL';

export interface EditOperation {
  type: EditOperationType;
  startLine?: number;
  endLine?: number;
  anchorLine?: number;
  content: string[];
}

export interface HashSection {
  filePath: string;
  fileHash: string;
  bodyLines: string[];
}

const HASH_HEADER = /^\s*(?:>>>|>>)?\s*\[([^\]]+)#([A-Fa-f0-9]{4})\]\s*$/;
const LINE_PREFIX = /^\s*(?:>>>|>>)?\s*(?:[+*-]\s*)?(\d+):(.*)$/;

export function parseEditContent(content: string): HashSection[] {
  const sections: HashSection[] = [];
  let current: HashSection | undefined;
  for (const line of content.split('\n')) {
    const header = HASH_HEADER.exec(line);
    if (header) {
      if (current) sections.push(current);
      current = { filePath: header[1], fileHash: header[2].toUpperCase(), bodyLines: [] };
    } else if (current) {
      current.bodyLines.push(line);
    }
  }
  if (current) sections.push(current);
  return sections;
}

export function parseEditBody(
  sections: HashSection[],
): Array<HashSection & { operations: EditOperation[] }> {
  return sections.map((section) => ({
    ...section,
    operations: parseOperations(section.bodyLines),
  }));
}

function parseOperations(lines: string[]): EditOperation[] {
  const operations: EditOperation[] = [];
  let pending: EditOperation | undefined;
  for (const line of lines) {
    const command = parseCommand(line);
    if (command) {
      if (pending) operations.push(pending);
      pending = command;
    } else if (pending && pending.type !== 'DEL') {
      pending.content.push(stripLinePrefix(line));
    }
  }
  if (pending) operations.push(pending);
  return operations;
}

function parseCommand(line: string): EditOperation | null {
  const clean = line.replace(/^\s*(?:>>>|>>)\s*/, '').trim();
  const transform = /^(SWAP|DEL)\s+(\d+)(?:(?:\.)?=(\d+))?\s*:?$/i.exec(clean);
  if (transform) {
    const startLine = Number(transform[2]);
    return { type: transform[1].toUpperCase() as 'SWAP' | 'DEL', startLine,
      endLine: Number(transform[3] ?? startLine), content: [] };
  }
  const anchored = /^INS\s+(BEFORE|POST)\s+(\d+)\s*:?$/i.exec(clean);
  if (anchored) return { type: `INS_${anchored[1].toUpperCase()}` as EditOperationType,
    anchorLine: Number(anchored[2]), content: [] };
  const edge = /^INS\s+(HEAD|TAIL)\s*:?$/i.exec(clean);
  if (edge) return { type: `INS_${edge[1].toUpperCase()}` as EditOperationType, content: [] };
  return null;
}

function stripLinePrefix(line: string): string {
  return LINE_PREFIX.exec(line)?.[2] ?? line;
}

export function stripWriteContent(content: string): string {
  return content.split('\n').map((line) => {
    if (HASH_HEADER.test(line)) return '';
    return stripLinePrefix(line);
  }).join('\n');
}

type Transform = EditOperation & { startLine: number; endLine: number };

export function applyEdits(content: string, edits: EditOperation[]): string {
  const lines = content.split('\n');
  const transforms = collectTransforms(edits, lines.length);
  const insertions = collectInsertions(edits, lines.length);
  const result: string[] = [];
  let index = 0;
  while (index < lines.length) {
    result.push(...(insertions.get(index) ?? []));
    const transform = transforms.get(index);
    if (!transform) {
      result.push(lines[index]);
      index += 1;
      continue;
    }
    if (transform.type === 'SWAP') result.push(...transform.content);
    index = transform.endLine;
  }
  result.push(...(insertions.get(lines.length) ?? []));
  return result.join('\n');
}

function collectTransforms(edits: EditOperation[], lineCount: number): Map<number, Transform> {
  const starts = new Map<number, Transform>();
  const occupied = new Set<number>();
  for (const edit of edits.filter(isTransform)) {
    validateRange(edit, lineCount);
    for (let line = edit.startLine; line <= edit.endLine; line += 1) {
      if (occupied.has(line)) throw new Error(`Edit ranges overlap at line ${line}`);
      occupied.add(line);
    }
    starts.set(edit.startLine - 1, edit);
  }
  return starts;
}

function isTransform(edit: EditOperation): edit is Transform {
  return (edit.type === 'SWAP' || edit.type === 'DEL')
    && edit.startLine !== undefined && edit.endLine !== undefined;
}

function validateRange(edit: Transform, lineCount: number): void {
  const valid = edit.startLine >= 1 && edit.endLine >= edit.startLine
    && edit.endLine <= lineCount;
  if (!valid) throw new Error(`Invalid ${edit.type} range ${edit.startLine}-${edit.endLine}`);
}

function collectInsertions(edits: EditOperation[], lineCount: number): Map<number, string[]> {
  const insertions = new Map<number, string[]>();
  for (const edit of edits.filter((item) => item.type.startsWith('INS_'))) {
    const boundary = insertionBoundary(edit, lineCount);
    insertions.set(boundary, [...(insertions.get(boundary) ?? []), ...edit.content]);
  }
  return insertions;
}

function insertionBoundary(edit: EditOperation, lineCount: number): number {
  if (edit.type === 'INS_HEAD') return 0;
  if (edit.type === 'INS_TAIL') return lineCount;
  const anchor = edit.anchorLine;
  if (anchor === undefined || anchor < 1 || anchor > lineCount) {
    throw new Error(`Invalid ${edit.type} anchor ${anchor ?? 'missing'}`);
  }
  return edit.type === 'INS_BEFORE' ? anchor - 1 : anchor;
}

export interface EditRecoveryResult {
  success: boolean;
  newEdits?: EditOperation[];
  reason?: string;
}

export function mapEditsOntoLive(
  oldText: string,
  liveText: string,
  edits: EditOperation[],
): EditRecoveryResult {
  const oldLines = oldText.split('\n');
  const liveLines = liveText.split('\n');
  const mapped: EditOperation[] = [];
  for (const edit of edits) {
    const next = remapEdit(edit, oldLines, liveLines);
    if (!next) return { success: false, reason: describeRecoveryFailure(edit) };
    mapped.push(next);
  }
  return { success: true, newEdits: mapped };
}

function remapEdit(
  edit: EditOperation,
  oldLines: string[],
  liveLines: string[],
): EditOperation | null {
  if (edit.type === 'INS_HEAD' || edit.type === 'INS_TAIL') return { ...edit };
  if (isTransform(edit)) {
    const block = oldLines.slice(edit.startLine - 1, edit.endLine);
    const position = findUniqueBlock(block, liveLines);
    if (position === null) return null;
    return { ...edit, startLine: position + 1, endLine: position + block.length };
  }
  const anchor = edit.anchorLine;
  if (anchor === undefined || anchor > oldLines.length) return null;
  const position = findUniqueBlock([oldLines[anchor - 1]], liveLines);
  return position === null ? null : { ...edit, anchorLine: position + 1 };
}

function findUniqueBlock(block: string[], lines: string[]): number | null {
  const matches: number[] = [];
  for (let start = 0; start <= lines.length - block.length; start += 1) {
    const matchesHere = block.every((line, offset) => lines[start + offset] === line);
    if (matchesHere) matches.push(start);
  }
  return matches.length === 1 ? matches[0] : null;
}

function describeRecoveryFailure(edit: EditOperation): string {
  if (isTransform(edit)) return `Could not uniquely locate lines ${edit.startLine}-${edit.endLine}`;
  return `Could not uniquely locate anchor line ${edit.anchorLine ?? 'unknown'}`;
}
