// Task A1 — Tests for ShellExecutor (written before implementation)
import { run } from './test-runner';
const { runCommand, getGitStatus } = require('../src/tool-registry/ShellExecutor');
const assert = require('node:assert');

run('runCommand executes echo and captures stdout', async () => {
  const result = await runCommand('echo hello');
  if (!result.stdout.includes('hello')) throw new Error(`expected "hello" in output, got "${result.stdout}"`);
});

run('rejects commands containing semicolons', async () => {
  try { await runCommand('ls; echo hacked'); throw new Error('should have thrown'); }
  catch (err: unknown) { assert.ok(err instanceof Error && err.message.toLowerCase().includes('rejected')); }
});

run('rejects commands with backticks', async () => {
  try { await runCommand('echo `whoami`'); throw new Error('should have thrown'); }
  catch (err: unknown) { assert.ok(err instanceof Error && err.message.toLowerCase().includes('rejected')); }
});

run('getGitStatus returns something when inside a repo', async () => {
  const output = await getGitStatus();
  if (typeof output !== 'string') throw new Error(`expected string, got ${typeof output}`);
});
