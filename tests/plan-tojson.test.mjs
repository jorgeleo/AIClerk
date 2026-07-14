// Task J2 — Tests for Plan.toJSON() including createdAt.
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ J2: ${msg}`); failures++; throw err; }
}

await check('J2-1: PlanModel exports toJSON method', async () => {
  const src = execSync("cat src/state-manager/PlanModel.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('toJSON()')) throw new Error('missing toJSON method');
});

await check('J2-2: Plan.toJSON includes createdAt', async () => {
  const src = execSync("cat src/state-manager/PlanModel.ts", { cwd, encoding: 'utf8' });
  
  // The toJSON output must contain 'createdAt'.
  if (!src.includes('toJSON') || !src.match(/toJSON[^}]*createdAt/m)) throw new Error('toJSON should include createdAt');
});

await check('J2-3: Plan.toJSON is serializable at runtime', async () => {
  execSync("npx tsc -p tsconfig.json --outDir /tmp/j2-out", { cwd, encoding: 'utf8' });
  
  const code = `
const pm = require('/tmp/j2-out/src/state-manager/PlanModel');
const p = pm.createPlan('j2', 'test');
const json = JSON.stringify(p.toJSON());
if (!json) throw new Error('no toJSON result');
console.log(json);
`;
  const out = execSync(`node -e "${code.replace(/"/g, '\\"')}"`, { cwd, encoding: 'utf8' }).trim();
  
  if (!out.includes('createdAt')) throw new Error(`toJSON missing createdAt in output: ${out}`);
});

if (failures > 0) process.exit(1);
