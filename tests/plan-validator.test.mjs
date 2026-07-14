// Task B2 — Tests for PlanValidator (written before implementation)
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await check('isValidPlan returns true for a well-formed plan', async () => {
  const { isValidPlan, isStepStatusValid, isStepTypeValid } = await import('../src/state-manager/PlanValidator.js');
  
  // Construct a minimal valid plan object (no Plan interface needed)
  const plan = { id: 'test-1', createdAt: new Date().toISOString(), status: 'planning', taskDescription: 'test' };
  assert.ok(isValidPlan(plan), 'should be valid with required fields');
});

await check('isValid rejects plans with missing required fields (id)', async () => {
  const { isValidPlan } = await import('../src/state-manager/PlanValidator.js');
  const plan = { createdAt: new Date().toISOString(), taskDescription: 'test' }; // no id
  assert.ok(!isValidPlan(plan), 'should reject missing id');
});

await check('isStepTypeValid accepts all 5 step types from spec', async () => {
  const { isStepTypeValid } = await import('../src/state-manager/PlanValidator.js');
  for (const type of ['plan', 'code-gen', 'test-run', 'review', 'refactor']) {
    assert.ok(isStepTypeValid(type), `type ${type} should be valid`);
  }
  // Invalid type
  assert.ok(!isStepTypeValid('invalid-type'), 'should reject unknown type');
});

await check('isStepStatusValid accepts all 4 step statuses from spec', async () => {
  const { isStepStatusValid } = await import('../src/state-manager/PlanValidator.js');
  for (const status of ['pending', 'in-progress', 'done', 'failed']) {
    assert.ok(isStepStatusValid(status), `status ${status} should be valid`);
  }
  // Invalid status
  assert.ok(!isStepStatusValid('unknown'), 'should reject unknown status');
});

if (failures > 0) process.exit(1);
