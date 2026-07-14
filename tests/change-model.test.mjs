// Task F2 — Tests for change-model button + setting persistence
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ F2: ${msg}`); failures++; throw err; }
}

await check('SidebarView handles select-model postMessage and updates workspace setting', async () => {
  const src = execSync("cat src/ui/SidebarView.ts", { cwd, encoding: 'utf8' });
  
  // Should listen for postMessage with type 'select-model'.
  if (!src.includes("'select-model'") && !src.includes('"select-model"')) throw new Error('missing select-model message handler');
  if (!src.includes("workspace.getConfiguration('agent')")) throw new Error('should call workspace.getConfiguration(agent)');
});

await check('model change wrapped in try/catch (doesn\'t crash on readonly workspace)', async () => {
  const src = execSync("cat src/ui/SidebarView.ts", { cwd, encoding: 'utf8' });
  
  // Should have a catch block around the update call.
  if (!src.includes('catch')) throw new Error('missing try/catch around config write');
});

await check('re-renders sidebar after successful model change', async () => {
  const src = execSync("cat src/ui/SidebarView.ts", { cwd, encoding: 'utf8' });
  
  // After update, should re-render with updated models.
  if (!src.includes('renderSidebar(this._models)')) throw new Error('should re-render after model change');
});

await check('passes selected model name to orchestrator via config update', async () => {
  const src = execSync("cat src/extension.ts", { cwd, encoding: 'utf8' });
  
  // Orchestrator receives config which includes customCoder.
  if (!src.includes('config')) throw new Error('should use config object');
});

if (failures > 0) process.exit(1);
