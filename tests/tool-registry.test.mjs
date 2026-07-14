// Task A3 — Tests for ToolRegistry (written before implementation)
import * as fs from 'node:path';
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await check('registry exposes readFile, writeFile, appendFile methods', async () => {
  const { ToolRegistry } = await import('../src/tool-registry/ToolRegistry.js');
  const reg = new ToolRegistry('/tmp/test-workspace');
  if (typeof reg.readFile !== 'function') throw new Error('readFile not a function');
  if (typeof reg.writeFile !== 'function') throw new Error('writeFile not a function');
  if (typeof reg.appendFile !== 'function') throw new Error('appendFile not a function');
});

await check('registry exposes runCommand and getGitStatus', async () => {
  const { ToolRegistry } = await import('../src/tool-registry/ToolRegistry.js');
  const reg = new ToolRegistry('/tmp/test-workspace');
  if (typeof reg.runCommand !== 'function') throw new Error('runCommand not a function');
  if (typeof reg.getGitStatus !== 'function') throw new Error('getGitStatus not a function');
});

await check('file operations reject paths escaping workspaceRoot', async () => {
  const { ToolRegistry } = await import('../src/tool-registry/ToolRegistry.js');
  const reg = new ToolRegistry('/tmp/workspace');
  try {
    // This should be rejected — tries to escape the workspace root
    await reg.readFile('./../../../etc/passwd');
    throw new Error('should have rejected path traversal');
  } catch (err) {
    assert.ok(err instanceof Error && err.message.toLowerCase().includes('outside'));
  }
});

await check('ToolRegistry can be instantiated with a workspace root', async () => {
  const { ToolRegistry } = await import('../src/tool-registry/ToolRegistry.js');
  const reg = new ToolRegistry('/workspace/my-project');
  assert.ok(reg); // just verify it constructed without error
});

if (failures > 0) process.exit(1);
