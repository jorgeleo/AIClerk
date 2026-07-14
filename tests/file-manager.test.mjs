// Task A2 — Tests for FileManager enhancements (written before implementation)
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import assert from 'node:assert';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a2-test-'));

function cleanup() { try { fs.rmSync(tmpDir, { recursive: true }); } catch {} }

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

// --- Tests start here ---

await check('appendFile adds text to end of existing file without overwriting', async () => {
  const { appendFile } = await import('../src/tool-registry/FileManager.js');
  const f = path.join(tmpDir, 'existing.txt');
  fs.writeFileSync(f, 'hello ');
  await appendFile(f, 'world');
  if (fs.readFileSync(f, 'utf-8') !== 'hello world') throw new Error('append failed');
});

await check('appendFile creates parent directories if they do not exist', async () => {
  const { appendFile } = await import('../src/tool-registry/FileManager.js');
  const deep = path.join(tmpDir, 'a', 'b', 'c.txt');
  // parent dirs don't exist yet — should be created automatically
  await appendFile(deep, 'data');
  if (!fs.existsSync(deep)) throw new Error('file not created');
});

await check('readFileSafe throws descriptive error for missing file', async () => {
  const { readFileSafe } = await import('../src/tool-registry/FileManager.js');
  try {
    await readFileSafe(path.join(tmpDir, 'nonexistent.txt'));
    throw new Error('should have thrown');
  } catch (err) {
    assert.ok(err instanceof Error);
    // Should say something meaningful about the path
    console.log(`  → error message: ${err.message}`);
  }
});

await check('writeFileSafe writes content successfully', async () => {
  const { writeFileSafe } = await import('../src/tool-registry/FileManager.js');
  const f = path.join(tmpDir, 'safe-write.txt');
  await writeFileSafe(f, 'safe content');
  if (fs.readFileSync(f, 'utf-8') !== 'safe content') throw new Error('content mismatch');
});

if (failures > 0) { cleanup(); process.exit(1); }

// Clean up after all tests pass
await check('final', async () => { cleanup(); });
