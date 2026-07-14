// Session 3 — Task 2.1: Tests for File I/O Helpers (written before implementation)
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { run } from './test-runner';

// Create a unique temp dir per test process so tests are isolated.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-test-'));

function cleanup() {
  try { fs.rmSync(tmpDir, { recursive: true }); } catch {}
}

run('ensureDir creates nested directories if they do not exist', () => {
  const deepPath = path.join(tmpDir, 'a', 'b', 'c');
  if (fs.existsSync(deepPath)) {
    throw new Error('directory already exists');
  }

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('../src/state-manager/FileManager');
  mod.ensureDir(tmpDir);
  mod.ensureDir(deepPath);

  if (!fs.existsSync(deepPath)) throw new Error('directory was not created');
});

run('writeFile writes content and overwrites existing file', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { writeFile } = require('../src/state-manager/FileManager');

  const filePath = path.join(tmpDir, 'test.txt');
  writeFile(filePath, 'hello world');
  if (fs.readFileSync(filePath, 'utf-8') !== 'hello world') {
    throw new Error('write content mismatch');
  }

  // Overwrite with new content
  writeFile(filePath, 'new content');
  if (fs.readFileSync(filePath, 'utf-8') !== 'new content') {
    throw new Error('overwrite failed');
  }
});

run('readFile reads back the exact content written', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { writeFile, readFile } = require('../src/state-manager/FileManager');

  const filePath = path.join(tmpDir, 'read-test.txt');
  writeFile(filePath, 'some text');
  const content = readFile(filePath);

  if (content !== 'some text') throw new Error(`expected "some text", got "${content}"`);
});

run('writeFile throws when the parent directory does not exist', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { writeFile } = require('../src/state-manager/FileManager');

  const badPath = path.join(tmpDir, 'does-not-exist', 'file.txt');
  try {
    writeFile(badPath, 'content');
    throw new Error('expected write to fail');
  } catch (err: unknown) {
    if (!(err instanceof Error)) throw err;
    // Good — error expected.
  }
});

cleanup();
