// Task A2: FileManager enhancements for tool-registry
import * as fs from 'node:fs';
import * as path from 'node:path';

/** Append text to end of file; create parent dirs if needed. */
export async function appendFile(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath);
  await new Promise((resolve) => (fs.mkdir(dir, { recursive: true }, () => resolve(undefined)) as any));
  return new Promise((resolve, reject) => fs.appendFile(filePath, content, 'utf-8', (err) => (err ? reject(err) : resolve())));
}

/** Read file with a descriptive error message on failure. */
export async function readFileSafe(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    fs.readFile(filePath, 'utf-8', (err, data) => {
      if (err) reject(new Error(`read failed: ${filePath} (${err.message})`));
      else resolve(data);
    });
  });
}

/** Write file; create parent directories automatically. */
export async function writeFileSafe(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath);
  await new Promise((resolve) => (fs.mkdir(dir, { recursive: true }, () => resolve(undefined)) as any));
  return new Promise((resolve, reject) => fs.writeFile(filePath, content, 'utf-8', (err) => (err ? reject(err) : resolve())));
}
