// Task 1 (Session 1) — Tests for ContextBuilder wiring into Orchestrator.
import { run } from './test-runner';
import { createPlan, type PlanStep } from '../src/state-manager/PlanModel';

run('executeNextStep passes built context to LLM client', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  let capturedContext: any[] | null = null;

  // Use _mockLLMClient directly (bypasses callLLM's real OllamaClient creation).
  class SpyingOrch extends orchestrator.AgentOrchestrator {
    constructor(chatView: any) {
      super({} as any, chatView);
    }

    protected _createLLMClient(_config: any) {
      return {
        generateStream(ctx: any[]) {
          capturedContext = ctx;
          return (async function* () { yield JSON.stringify({ summary: 'ok' }); })();
        },
      };
    }
  }

  const plan = createPlan('ctx-test-1', 'Write a hello world program');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'code-gen', description: 'write main.py', status: 'pending' });

  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new SpyingOrch(chatView);

  // Inject the spy as mock client so callLLM uses it.
  (agent as any)._mockLLMClient = {
    generateStream(ctx: any[]) {
      capturedContext = ctx;
      return (async function* () { yield JSON.stringify({ summary: 'ok' }); })();
    },
  };

  await agent.executeNextStep(plan);

  if (!capturedContext) throw new Error('context was never captured');
  if (!Array.isArray(capturedContext)) {
    throw new Error(`expected context to be an array, got ${typeof capturedContext}`);
  }
});

run('executeNextStep does NOT send empty messages object to LLM', async () => {
  const orchestrator = require('../src/orchestrator/AgentOrchestrator');

  let capturedContext: any = null;

  class SpyingOrch extends orchestrator.AgentOrchestrator {
    constructor(chatView: any) {
      super({} as any, chatView);
    }

    protected _createLLMClient(_config: any) {
      return {
        generateStream(ctx: any[]) {
          capturedContext = ctx;
          return (async function* () { yield JSON.stringify({ summary: 'ok' }); })();
        },
      };
    }
  }

  const plan = createPlan('ctx-test-2', 'A different task');
  plan.status = 'executing';
  plan.steps.push({ index: 1, type: 'plan', description: 'design phase', status: 'pending' });

  const selector = new orchestrator.ModelSelector({ autoSwitch: true });
  const chatView = { show: () => {} };
  const agent = new SpyingOrch(chatView);

  (agent as any)._mockLLMClient = {
    generateStream(ctx: any[]) {
      capturedContext = ctx;
      return (async function* () { yield JSON.stringify({ summary: 'ok' }); })();
    },
  };

  await agent.executeNextStep(plan);

  if (capturedContext && typeof capturedContext === 'object' && !Array.isArray(capturedContext)) {
    throw new Error('context should be an array, not a plain object like {messages}');
  }

  const flat = JSON.stringify(capturedContext);
  if (!flat.includes('A different task')) {
    throw new Error(`expected context to include task "A different task", got: ${JSON.stringify(capturedContext)}`);
  }
});
