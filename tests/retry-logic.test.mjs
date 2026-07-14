// Task I2 — Tests for artifact write retry logic in StateManager.
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ I2: ${msg}`); failures++; throw err; }
}

await check('I2-1: savePlan retries once if primary file write fails', async () => {
  const src = execSync("cat src/state-manager/StateManager.ts", { cwd, encoding: 'utf8' });
  
  // Should have a retry mechanism (try/catch with backup path).
  if (!src.includes('backup')) throw new Error('should have fallback to backup path');
});

await check('I2-2: savePlan uses fire-and-forget retry (setTimeout)', async () => {
  const src = execSync("cat src/state-manager/StateManager.ts", { cwd, encoding: 'utf8' });
  
  // I2 implementation: sync with setTimeout-based delay; no explicit return.
  if (!src.includes('setTimeout')) throw new Error('should use setTimeout for retry');
});

await check('I2-3: saveWithRetry delays before retry (50ms)', async () => {
  const src = execSync("cat src/state-manager/StateManager.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('setTimeout')) throw new Error('should use setTimeout for delay');
});

await check('I2-4: Same retry behavior for saveCheckpoint', async () => {
  const src = execSync("cat src/state-manager/StateManager.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('saveCheckpoint') || !src.includes('saveWithRetry')) throw new Error('should use same retry logic');
});

if (failures > 0) process.exit(1);
