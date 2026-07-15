// Task 12 (Session 8) — Tests for regenerateCurrentPlan public API.
import { run } from './test-runner';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

function mktmp(prefix = 'aiclerk-test-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

run('regenerateCurrentPlan returns null when currentPlan is null', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-explicit-any
  const { AgentOrchestrator } = require('../src/orchestrator/AgentOrchestrator');

  const chatView: any = { show() {}, showPlanOverview() {} };
  const orchestrator = new AgentOrchestrator(
    {} as any,
    chatView,
    undefined, // stateManager
    undefined, // modelSelector
    undefined, // config
  );

  const result = await orchestrator.regenerateCurrentPlan();
  if (result !== null) throw new Error('should return null when no current plan');
});

run('regenerateCurrentPlan returns null when plan status is not executing', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-explicit-any
  const { AgentOrchestrator, MockStateManager } = require('../src/orchestrator/AgentOrchestrator');

  const chatView: any = { show() {}, showPlanOverview() {} };
  const mockSM = new MockStateManager();

  // Create a plan with status 'completed' (not executing).
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createPlan } = require('../src/state-manager/PlanModel');
  const fakePlan: any = createPlan('x', 'y');
  fakePlan.status = 'completed';
  mockSM.savedPlan = fakePlan;

  const orchestrator = new AgentOrchestrator(
    {} as any,
    chatView,
    mockSM,
    undefined,
    undefined,
  );
  (orchestrator as any).currentPlan = fakePlan;

  // Mock the LLM so regenerateSteps doesn't hit the network.
  orchestrator._mockLLMClient = { generateStream: async function*() { yield ''; } };

  const result = await orchestrator.regenerateCurrentPlan();
  if (result !== null) throw new Error('should return null when plan is not executing');
});

run('regenerateSteps returns null when no current plan', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-explicit-any
  const { AgentOrchestrator } = require('../src/orchestrator/AgentOrchestrator');

  const chatView: any = { show() {}, showPlanOverview() {} };
  const orchestrator = new AgentOrchestrator(
    {} as any,
    chatView,
  );

  const result = await orchestrator.regenerateSteps();
  if (result !== null) throw new Error('should return null when no current plan');
});
