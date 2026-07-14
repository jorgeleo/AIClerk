import * as fs from 'node:fs';
import * as path from 'node:path';

/** Ensure that a directory (and parent dirs) exists. */
export function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/** Write content to a file (throws if the parent dir does not exist). */
export function writeFile(filePath: string, content: string): void {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf-8');
}

/** Read file contents as UTF-8 text. */
export function readFile(filePath: string): string {
  return fs.readFileSync(filePath, 'utf-8');
}
