// Task A1 — Tests for ShellExecutor (written before implementation)
const { runCommand, getGitStatus } = require('../src/tool-registry/ShellExecutor');
const assert = require('node:assert');

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

// --- Tests start here ---

await check('runCommand executes echo and captures stdout', async () => {
  const result = await runCommand('echo hello');
  assert.ok(result.stdout.includes('hello'), `expected "hello" in output, got "${result.stdout}"`);
});

await check('rejects commands containing semicolons', async () => {
  try { await runCommand('ls; echo hacked'); throw new Error('should have thrown'); }
  catch (err) { assert.ok(err instanceof Error && err.message.toLowerCase().includes('rejected')); }
});

await check('rejects commands with backticks', async () => {
  try { await runCommand('echo `whoami`'); throw new Error('should have thrown'); }
  catch (err) { assert.ok(err instanceof Error && err.message.toLowerCase().includes('rejected')); }
});

await check('getGitStatus returns something when inside a repo', async () => {
  const output = await getGitStatus();
  if (typeof output !== 'string') throw new Error(`expected string, got ${typeof output}`);
});

if (failures > 0) process.exit(1);
