// Task B1 — Tests for checkpoint saving in orchestrator (written before implementation)
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import assert from 'node:assert';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1-test-'));

function cleanup() { try { fs.rmSync(tmpDir, { recursive: true }); } catch {} }
cleanup();

let failures = 0;

function check(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); } catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

async function checkAsync(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); } catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await checkAsync('executeNextStep saves a checkpoint after successfully completing a step', async () => {
  const { AgentOrchestrator, ModelSelector, MockStateManager } = await import('../src/orchestrator/AgentOrchestrator.js');
  const { createPlan } = await import('../src/state-manager/PlanModel.js');

  const plan = createPlan('b1-plan-1', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'first step', status: 'pending' });

  // Use a real state manager that writes to disk
  const sm = new MockStateManager();
  sm.savePlan = function(dir, p) { this.savedPlan = p; };

  const selector = new ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, sm, selector);

  // Before execution, no checkpoint should be in the state manager
  if (sm.savedCheckpoint) throw new Error('checkpoint should not exist yet');

  await agent.executeNextStep(plan);

  // After successful step, checkpoint should have been saved
  if (!sm.savedCheckpoint) throw new Error('checkpoint was NOT saved after executeNextStep');
});

await checkAsync('checkpoint contains correct planId and stepIndex (last completed step)', async () => {
  const { AgentOrchestrator, ModelSelector, MockStateManager } = await import('../src/orchestrator/AgentOrchestrator.js');
  const { createPlan } = await import('../src/state-manager/PlanModel.js');

  const plan = createPlan('b1-plan-2', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'first step', status: 'pending' });

  const sm = new MockStateManager();
  sm.savePlan = function(dir, p) { this.savedPlan = p; };

  const selector = new ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, sm, selector);

  await agent.executeNextStep(plan);

  if (sm.savedCheckpoint.planId !== 'b1-plan-2') throw new Error(`planId mismatch: ${sm.savedCheckpoint.planId}`);
  if (sm.savedCheckpoint.stepIndex !== 0) throw new Error(`stepIndex mismatch: ${sm.savedCheckpoint.stepIndex}`);
});

await checkAsync('checkpoint history includes the new artifact reference', async () => {
  const { AgentOrchestrator, ModelSelector, MockStateManager } = await import('../src/orchestrator/AgentOrchestrator.js');
  const { createPlan } = await import('../src/state-manager/PlanModel.js');

  const plan = createPlan('b1-plan-3', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'first step', status: 'pending' });

  const sm = new MockStateManager();
  sm.savePlan = function(dir, p) { this.savedPlan = p; };

  const selector = new ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, sm, selector);

  await agent.executeNextStep(plan);

  if (!sm.savedCheckpoint.history || sm.savedCheckpoint.history.length === 0) throw new Error('checkpoint history is empty');
});

await checkAsync('on failure path, no checkpoint is saved (partial state not persisted)', async () => {
  const { AgentOrchestrator, ModelSelector, MockStateManager } = await import('../src/orchestrator/AgentOrchestrator.js');
  const { createPlan } = await import('../src/state-manager/PlanModel.js');

  const plan = createPlan('b1-plan-4', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'will fail step', status: 'pending' });

  // Create a failing state manager that throws on savePlan (simulating LLM failure)
  class FailingSM extends MockStateManager {
    savePlan(dir, p) { this.savedPlan = p; throw new Error('simulated LLM failure'); }
  }

  const sm = new FailingSM();
  const selector = new ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, sm, selector);

  await agent.executeNextStep(plan).catch(() => { /* expected failure */ });

  if (sm.savedCheckpoint) throw new Error('checkpoint was saved on failure path — should not have been');
});

cleanup();
if (failures > 0) process.exit(1);
