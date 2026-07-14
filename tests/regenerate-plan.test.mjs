// Task 5: Plan Regeneration on Step Failure (§10 Future)
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await check('regenerateSteps method exists on orchestrator', async () => {
  const { AgentOrchestrator, MockStateManager } = await import('../src/orchestrator/AgentOrchestrator.js');
  assert.ok(typeof (new AgentOrchestrator({ logError: () => {} }, {}).regenerateSteps) === 'function');
});

await check('regenerateSteps returns null when no currentPlan', async () => {
  const { AgentOrchestrator, MockStateManager } = await import('../src/orchestrator/AgentOrchestrator.js');
  const orchestrator = new AgentOrchestrator(
    { logError: () => {} },
    { show() {}, showPlanOverview() {} },
    new MockStateManager(), undefined, undefined, null,
  );
  assert.equal(await orchestrator.regenerateSteps(), null);
});

await check('regenerateSteps calls chat view with "Regenerating plan..." message', async () => {
  let lastShowMessage = '';
  const chatView = { show(msg) { lastShowMessage = msg; }, showPlanOverview() {} };

  const { AgentOrchestrator, MockStateManager } = await import('../src/orchestrator/AgentOrchestrator.js');
  
  const plan = { id: 'p-1', createdAt: new Date().toISOString(), status: 'executing', taskDescription: 'test message', currentStepIndex: 0, steps: [], getPendingStep() { return undefined; }, toJSON() { return this; } };

  const orchestrator = new AgentOrchestrator(
    { logError: () => {} }, chatView, new MockStateManager(), undefined, undefined, null,
  );
  orchestrator.currentPlan = plan;

  try { await orchestrator.regenerateSteps(); } catch (_err) {} // expected — no LLM

  assert.ok(lastShowMessage.includes('Regenerating'), `expected "Regenerating..." in chat message, got: ${lastShowMessage}`);
});

await check('if regeneration fails (no working LLM), plan status becomes failed', async () => {
  const { AgentOrchestrator, MockStateManager } = await import('../src/orchestrator/AgentOrchestrator.js');

  const plan = { id: 'p-2', createdAt: new Date().toISOString(), status: 'executing', taskDescription: 'fail regen test', currentStepIndex: 0, steps: [
    { index: 0, type: 'plan', description: 'step 0', status: 'done' },
    { index: 1, type: 'code-gen', description: 'step 1 (failed)', status: 'pending' },
  ], getPendingStep() { return undefined; }, toJSON() { return this; } };

  const orchestrator = new AgentOrchestrator(
    { logError: () => {} },
    { show() {}, showPlanOverview() {} },
    new MockStateManager(), undefined, undefined, null,
  );
  orchestrator.currentPlan = plan;
  
  // Force _createLLMClient to throw — so regeneration falls into the failure path.
  orchestrator._createLLMClient = () => { throw new Error('no mock'); };

  try { await orchestrator.regenerateSteps(); } catch (_err) {}

  assert.equal(plan.status, 'failed', `plan status should be "failed" after bad regeneration, got "${plan.status}"`);
});

if (failures > 0) process.exit(1);
