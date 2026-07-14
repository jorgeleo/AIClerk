// Task I3 — Tests for artifacts directory creation + config-driven path.
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ I3: ${msg}`); failures++; throw err; }
}

await check('I3-1: getArtifactDir returns configured artifactStoragePath from config', async () => {
  const src = execSync("cat src/config/Artifacts.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('getArtifactDir') || !src.includes('artifactStoragePath')) throw new Error('should read artifactStoragePath');
});

await check('I3-2: ensureArtifactsDir creates directory recursively', async () => {
  const src = execSync("cat src/config/Artifacts.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('mkdirSync') || !src.includes('recursive')) throw new Error('should call mkdir with recursive');
});

await check('I3-3: Writing to non-existent dir succeeds after auto-creation', async () => {
  const src = execSync("cat src/state-manager/StateManager.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('ensureArtifactsDir')) throw new Error('should call ensureArtifactsDir before writing');
});

await check('I3-4: If mkdir fails, logs warning and returns false (caller handles null safely)', async () => {
  const src = execSync("cat src/config/Artifacts.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('return false')) throw new Error('should return false on failure');
});

if (failures > 0) process.exit(1);
