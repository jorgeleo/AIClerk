// Task 9 (Session 1) — Tests for startPlan() execution loop.
import { run } from './test-runner';
import { createPlan, type Plan, type PlanStep } from '../src/state-manager/PlanModel';

run('executeNextStep marks plan completed when no pending steps remain', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  const plan = createPlan('loop-test-1', 'Test task');
  (plan.status as any) = 'executing';
  plan.steps.push({ index: 0, type: 'code-gen', description: 'only step', status: 'pending' });

  const mockSM = new orchestrator.MockStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {}, showPlanOverview: () => {} };
  const agent = new orchestrator.AgentOrchestrator(
    {} as any, chatView, mockSM, selector, undefined,
  );

  // Inject a fake LLM client.
  (agent as any)._mockLLMClient = {
    generateStream() {
      return (async function* () { yield JSON.stringify({ summary: 'done' }); })();
    },
  };

  await agent.executeNextStep(plan);

  if (plan.status !== 'completed') {
    throw new Error(`expected status=completed, got ${plan.status}`);
  }
});
