// Task J3 — Tests for getPendingStep respecting currentStepIndex.
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ J3: ${msg}`); failures++; throw err; }
}

await check('J3-1: getPendingStep uses currentStepIndex for ordering', async () => {
  const src = execSync("cat src/state-manager/PlanModel.ts", { cwd, encoding: 'utf8' });
  
  // The implementation should reference currentStepIndex.
  if (!src.includes('getPendingStep') || !src.includes('currentStepIndex')) throw new Error('should use currentStepIndex in getPendingStep');
});

await check('J3-2: getPendingStep returns step with index > currentStepIndex', async () => {
  execSync("npx tsc -p tsconfig.json --outDir /tmp/j3-out", { cwd, encoding: 'utf8' });
  
  const code = `
const pm = require('/tmp/j3-out/src/state-manager/PlanModel');

const p = pm.createPlan('j3', 'test');
(p as any).currentStepIndex = 1;
p.steps.push(
  { index: 0, type: 'plan', description: 'a', status: 'pending' },
  { index: 1, type: 'plan', description: 'b', status: 'done' },
  { index: 2, type: 'code-gen', description: 'c', status: 'pending' },
);

const pending = p.getPendingStep();
console.log(pending?.description ?? 'NONE');
`;
  
  // Write to temp file and run with node --experimental-specifier-resolution=node or use .mjs
  execSync(`cat > /tmp/j3-test.mjs << 'ENDSCRIPT'
import * as pm from '/tmp/j3-out/src/state-manager/PlanModel.js';
const p = pm.createPlan('j3', 'test');
p.currentStepIndex = 1;
p.steps.push(
  { index: 0, type: 'plan', description: 'a', status: 'pending' },
  { index: 1, type: 'plan', description: 'b', status: 'done' },
  { index: 2, type: 'code-gen', description: 'c', status: 'pending' },
);
const pending = p.getPendingStep();
console.log(pending?.description ?? 'NONE');
ENDSCRIPT`);

  const out = execSync("node /tmp/j3-test.mjs", { cwd, encoding: 'utf8' }).trim();
  
  // Should return step with index 2 (first pending after currentStepIndex=1), not index 0.
  if (out !== 'c') throw new Error(`expected 'c', got '${out}'`);
});

await check('J3-3: getPendingStep returns undefined when no future pending steps exist', async () => {
  execSync("npx tsc -p tsconfig.json --outDir /tmp/j3b-out", { cwd, encoding: 'utf8' });
  
  const code = `
import * as pm from '/tmp/j3b-out/src/state-manager/PlanModel.js';

const p = pm.createPlan('j3b', 'test');
p.currentStepIndex = 2;
p.steps.push(
  { index: 0, type: 'plan', description: 'a', status: 'done' },
  { index: 1, type: 'code-gen', description: 'b', status: 'done' },
);

const pending = p.getPendingStep();
console.log(pending ?? 'NONE');
`;
  
  execSync(`cat > /tmp/j3b-test.mjs << 'ENDSCRIPT'
import * as pm from '/tmp/j3b-out/src/state-manager/PlanModel.js';

const p = pm.createPlan('j3b', 'test');
p.currentStepIndex = 2;
p.steps.push(
  { index: 0, type: 'plan', description: 'a', status: 'done' },
  { index: 1, type: 'code-gen', description: 'b', status: 'done' },
);

const pending = p.getPendingStep();
console.log(pending ?? 'NONE');
ENDSCRIPT`);

  const out = execSync("node /tmp/j3b-test.mjs", { cwd, encoding: 'utf8' }).trim();
  
  if (out !== 'NONE') throw new Error(`expected 'NONE', got '${out}'`);
});

if (failures > 0) process.exit(1);
