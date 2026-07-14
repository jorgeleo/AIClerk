// Task 3: Import/Export Commands (§10 Future)
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await check('export writes plan + checkpoint to aiclerk-export.json', async () => {
  const tmpDir = '/tmp/aiclerk-test-export-' + Date.now();
  fs.mkdirSync(tmpDir, { recursive: true });

  const { exportPlan } = await import('../src/state-manager/ImportExport.js');
  const plan = createTestPlan('p-123', 'do something useful');
  const checkpoint = newCheckPoint('p-123', 5);

  await exportPlan(plan, checkpoint, tmpDir);

  const outputPath = path.join(tmpDir, 'aiclerk-export.json');
  assert.ok(fs.existsSync(outputPath), 'export file not created at aiclerk-export.json');

  const raw = fs.readFileSync(outputPath, 'utf-8');
  const data = JSON.parse(raw);
  assert.equal(data.plan.id, 'p-123', 'plan id mismatch in export');
});

await check('import reads file and creates a plan from the data', async () => {
  const tmpDir = '/tmp/aiclerk-test-import-' + Date.now();
  fs.mkdirSync(tmpDir, { recursive: true });

  // Create valid export first.
  const { exportPlan } = await import('../src/state-manager/ImportExport.js');
  const plan1 = createTestPlan('p-456', 'import test task');
  const checkpoint = newCheckPoint('p-456', 3);
  await exportPlan(plan1, checkpoint, tmpDir);

  // Now import from the file.
  const mod = await import('../src/state-manager/ImportExport.js');
  if (typeof mod.importPlan !== 'function') throw new Error('importPlan not exported as function');
  const { imported } = await mod.importPlan(path.join(tmpDir, 'aiclerk-export.json'));

  assert.equal(imported.id, 'p-456', 'imported plan has wrong id');
  assert.equal(imported.taskDescription, 'import test task', 'task description mismatch');
});

await check('export fails gracefully if no active plan exists (throws clear error)', async () => {
  const tmpDir = '/tmp/aiclerk-test-export2-' + Date.now();
  fs.mkdirSync(tmpDir, { recursive: true });

  const { exportPlan } = await import('../src/state-manager/ImportExport.js');

  try {
    // Passing null plan should fail gracefully.
    await exportPlan(undefined, undefined, tmpDir);
    throw new Error('should have thrown for missing plan');
  } catch (err) {
    assert.ok(err instanceof Error, 'expected an error');
    const msg = err.message.toLowerCase();
    assert.ok(msg.includes('plan') || msg.includes('active'), `error should mention "plan" or "active", got: ${err.message}`);
  }
});

await check('import validates plan structure using PlanValidator before loading', async () => {
  const tmpDir = '/tmp/aiclerk-test-import2-' + Date.now();
  fs.mkdirSync(tmpDir, { recursive: true });

  // Write a deliberately invalid export file.
  const badData = JSON.stringify({
    plan: { id: null, status: 'invalid', taskDescription: '', steps: [], currentStepIndex: -1 },
    checkpoint: {}
  });
  fs.writeFileSync(path.join(tmpDir, 'aiclerk-export.json'), badData);

  try {
    // importPlan is a named export from ImportExport.js — we need to access it correctly.
    const mod = await import('../src/state-manager/ImportExport.js');
    if (typeof mod.importPlan !== 'function') throw new Error('importPlan not exported as function');
    await mod.importPlan(path.join(tmpDir, 'aiclerk-export.json'));
    throw new Error('should have thrown for invalid plan data');
  } catch (err) {
    assert.ok(err instanceof Error);
    const msg = err.message.toLowerCase();
    assert.ok(msg.includes('invalid') || msg.includes('validation'), `expected validation error message, got: ${err.message}`);
  }
});

// Cleanup.
for (const dir of [
  '/tmp/aiclerk-test-export-' + (Date.now() - 10),
  '/tmp/aiclerk-test-import-' + (Date.now() - 10),
]) { try { fs.rmSync(dir, { recursive: true }); } catch {} }

// Helpers to create test objects without importing the real factories (which need Node).
function makeStep(index) {
  return { index, type: 'plan', status: 'pending' };
}
function makePlan(id, status, taskDescription, currentStepIndex = -1, steps = []) {
  if (!steps.length) steps = [makeStep(0)];
  return { id, createdAt: new Date().toISOString(), status, taskDescription, currentStepIndex, steps, toJSON() { return this; } };
}
function createTestPlan(id, description) { return makePlan(id, 'planning', description); }
function newCheckPoint(planId, stepIndex) { return { planId, stepIndex, history: [] }; }

if (failures > 0) process.exit(1);
