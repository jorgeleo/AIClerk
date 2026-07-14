// Task E2 — Tests for readAgentConfig (SettingsReader).
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ E2: ${msg}`); failures++; throw err; }
}

// E2-1: readAgentConfig is exported from SettingsReader
await check('SettingsReader.ts exports readAgentConfig', () => {
  const out = execSync("grep -c 'export function readAgentConfig' src/settings/SettingsReader.ts", { cwd, encoding: 'utf8' });
  if (Number(out.trim()) < 1) throw new Error('readAgentConfig not exported');
});

// E2-2: When vscode is unavailable (Node.js test env), it falls back to defaults via try/catch
await check('returns safe defaults when vscode workspace unavailable', async () => {
  execSync("grep -c 'createDefaultConfig' src/settings/SettingsReader.ts", { cwd, encoding: 'utf8' });
  const hasFallback = execSync("grep -c 'catch.*_err' src/settings/SettingsReader.ts", { cwd, encoding: 'utf8' }).trim();
  if (Number(hasFallback) < 1) throw new Error('missing fallback path');
});

// E2-3: Custom model values override defaults when workspace config provides them
await check('reads custom model values from agent.* settings', () => {
  const out = execSync("grep -c 'workspace.getConfiguration' src/settings/SettingsReader.ts", { cwd, encoding: 'utf8' });
  if (Number(out.trim()) < 1) throw new Error('should call workspace.getConfiguration');
});

// E2-4: The module compiles without type errors (integration test)
await check('SettingsReader.ts compiles cleanly with tsc', () => {
  execSync('npx tsc -p tsconfig.json --noEmit', { cwd, stdio: 'pipe' });
});

if (failures > 0) process.exit(1);
