// Session 6 — Tests for Orchestrator State Machine (written before implementation)
import { run } from './test-runner';
import { createPlan, type PlanStep } from '../src/state-manager/PlanModel';

run('executeNextStep advances step status to done when LLM succeeds', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  const plan = createPlan('orch-test-1', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'first step', status: 'pending' });

  const mockSM = new orchestrator.MockStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, mockSM, selector);

  // Inject a fake LLM client.
  (agent as any)._mockLLMClient = {
    generateStream() {
      return (async function* () { yield JSON.stringify({ summary: 'done' }); })();
    },
  };

  const result = await agent.executeNextStep(plan);
  if (result.status !== 'completed') throw new Error('expected completed status');
  if (!mockSM.savedPlan) throw new Error('plan not saved');
});

run('executeNextStep throws when there is no pending step', async () => {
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
  }
});

run('executeNextStep fails the plan when LLM throws', async () => {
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
  }
});

run('executeNextStep increments plan.currentStepIndex on success', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  const plan = createPlan('c3-plan-1', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 2, type: 'code-gen', description: 'step', status: 'pending' });

  const mockSM = new orchestrator.MockStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, mockSM, selector);

  // Inject a fake LLM client.
  (agent as any)._mockLLMClient = {
    generateStream() {
      return (async function* () { yield JSON.stringify({ summary: 'done' }); })();
    },
  };

  await agent.executeNextStep(plan);
  if (plan.currentStepIndex !== 2) throw new Error(`expected currentStepIndex=2, got ${plan.currentStepIndex}`);
});

run('executeNextStep sets plan.status to completed when no pending steps remain', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  let plan = createPlan('c3-plan-2', 'Test task');
  (plan.status as any) = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'only step', status: 'pending' });

  const mockSM = new orchestrator.MockStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, mockSM, selector);

  (agent as any)._mockLLMClient = {
    generateStream() {
      return (async function* () { yield JSON.stringify({ summary: 'done' }); })();
    },
  };

  await agent.executeNextStep(plan);
  if (plan.status !== 'completed') throw new Error(`expected status=completed, got ${plan.status}`);
});

run('executeNextStep leaves plan as executing when pending steps remain', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  const plan = createPlan('c3-plan-3', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'step 1', status: 'pending' });
  plan.steps.push({ index: 1, type: 'code-gen', description: 'step 2', status: 'pending' });

  const mockSM = new orchestrator.MockStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, mockSM, selector);

  (agent as any)._mockLLMClient = {
    generateStream() {
      return (async function* () { yield JSON.stringify({ summary: 'done' }); })();
    },
  };

  await agent.executeNextStep(plan);
  if (plan.status !== 'executing') throw new Error(`expected status=executing, got ${plan.status}`);
});

run('executeNextStep passes artifact to chat view', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  let showMsg = '';
  let showArtifact: string | null | undefined;

  const plan = createPlan('c3-plan-4', 'Test task');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'code-gen', description: 'step', status: 'pending' });

  const mockSM = new orchestrator.MockStateManager();
  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: (msg: string, artifact?: string | null) => { showMsg = msg; showArtifact = artifact; } };
  const agent = new orchestrator.AgentOrchestrator({} as any, chatView, mockSM, selector);

  // Inject a fake LLM client that returns an artifact path.
  (agent as any)._mockLLMClient = {
    generateStream() {
      return (async function* () { yield JSON.stringify({ summary: 'done', artifact: 'step_output' }); })();
    },
  };

  await agent.executeNextStep(plan);
  if (!showMsg.includes('Done')) throw new Error(`chat message unexpected: ${showMsg}`);
  if (showArtifact !== 'step_output') throw new Error(`expected artifact=step_output, got ${showArtifact}`);
});
