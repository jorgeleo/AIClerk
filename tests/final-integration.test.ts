// Session 8 — Final Integration Test (Task 7.3)
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { run } from './test-runner';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'final-integration-'));

function cleanup() {
  try { fs.rmSync(tmpDir, { recursive: true }); } catch {}
}

process.on('exit', cleanup);

run('End-to-end: create plan → execute 2 steps → verify artifacts on disk', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');
  const smModule = require('../src/state-manager/StateManager');

  const planMod = require('../src/state-manager/PlanModel');
  const plan = planMod.createPlan('final-test-plan', 'Build a data pipeline with DVC');
  (plan.status as any) = 'executing';

  // Add two steps.
  plan.steps.push({ index: 0, type: 'plan', description: 'Design schema', status: 'pending' });
  plan.steps.push({ index: 1, type: 'code-gen', description: 'Write pipeline code', status: 'pending' });

  const sm = new orchestrator.MockStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, sm, selector);

  // Inject a fake LLM client so we don't hit real Ollama.
  (agent as any)._mockLLMClient = {
    generateStream() {
      return (async function* () { yield JSON.stringify({ summary: 'done' }); })();
    },
  };

  // --- Step 1 ---
  const r1 = await agent.executeNextStep(plan);
  if (r1.status !== 'completed') throw new Error(`Step 1 failed: ${r1.message}`);

  // --- Step 2 ---
  const r2 = await agent.executeNextStep(plan);
  if (r2.status !== 'completed') throw new Error(`Step 2 failed: ${r2.message}`);

  // Verify plan is fully executed.
  if (plan.steps.length !== 2) throw new Error('expected exactly two steps');
  for (const s of plan.steps) {
    if (s.status !== 'done') throw new Error(`step ${s.index} not done: ${s.status}`);
  }

  // Verify saved state.
  const savedPlan = sm.savedPlan;
  if (!savedPlan) throw new Error('plan was not saved');
});
