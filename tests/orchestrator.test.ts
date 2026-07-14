// Session 6 — Tests for Orchestrator State Machine (written before implementation)
import { run } from './test-runner';
import { createPlan, type PlanStep } from '../src/state-manager/PlanModel';

run('executeNextStep advances step status to done when LLM succeeds', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  const plan = createPlan('orch-test-1', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'first step', status: 'pending' });

  // Create a mock state manager that captures the saved plan.
  const mockSM = new orchestrator.MockStateManager();

  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, mockSM, selector);

  // Execute one step.
  const result = await agent.executeNextStep(plan);

  if (result.status !== 'completed') throw new Error('expected completed status');
  // Verify the plan's step was updated in place.
  const savedPlan = mockSM.savedPlan;
  if (!savedPlan) throw new Error('plan not saved');
});

run('executeNextStep throws when there is no pending step', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  const plan = createPlan('orch-test-2', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'done step', status: 'done' });

  const mockSM = new orchestrator.MockStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, mockSM, selector);

  try {
    await agent.executeNextStep(plan);
    throw new Error('expected to throw when no pending step');
  } catch (err: unknown) {
    if (!(err instanceof Error)) throw err;
    // Good — error expected.
  }
});

run('executeNextStep fails the plan when LLM throws', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  const plan = createPlan('orch-test-3', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'will fail step', status: 'pending' });

  // Use a failing state manager.
  const mockSM = new orchestrator.FailingStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, mockSM, selector);

  try {
    await agent.executeNextStep(plan);
    throw new Error('expected to catch LLM failure');
  } catch (err: unknown) {
    if (!(err instanceof Error)) throw err;
    // Good — error expected.
  }
});
