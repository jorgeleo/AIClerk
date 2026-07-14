// Task C1 — Tests for startPlan generating steps via LLM (written before implementation)
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await check('startPlan calls the LLM with a planning prompt and receives step definitions', async () => {
  const { AgentOrchestrator, ModelSelector } = await import('../src/orchestrator/AgentOrchestrator.js');

  class CaptureClient {
    constructor() { this.capturedCtx = null; }
    getConfig() { return {}; }
    async *generateStream(ctx) {
      this.capturedCtx = ctx;
      yield JSON.stringify({ summary: 'ok', artifact: null });
    }
  }

  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, null, new ModelSelector({ autoSwitch: true }));
  
  // Store a client we can inspect
  let lastClient = null;
  agent._createLLMClient = (config) => {
    const c = new CaptureClient();
    lastClient = c;
    return c;
  };

  await agent.startPlan('Build a data pipeline');
  
  if (!lastClient?.capturedCtx) throw new Error('LLM was not called');
});

await check('generated steps are added to plan.steps array before returning', async () => {
  const { AgentOrchestrator } = await import('../src/orchestrator/AgentOrchestrator.js');

  class EmptyClient {
    constructor() {}
    getConfig() { return {}; }
    async *generateStream(_ctx) { yield JSON.stringify({ summary: 'ok', artifact: null }); }
  }

  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, null);
  
  let capturedPlanId = '';
  agent._createLLMClient = (config) => new EmptyClient();
  
  await agent.startPlan('Build a feature');
  
  if (!agent.currentPlan) throw new Error('no plan created');
  if (agent.currentPlan.steps.length === 0) throw new Error('plan has no steps after startPlan');
});

await check('each generated step has type, description, and index', async () => {
  const { AgentOrchestrator } = await import('../src/orchestrator/AgentOrchestrator.js');

  class EmptyClient {
    constructor() {}
    getConfig() { return {}; }
    async *generateStream(_ctx) { yield JSON.stringify({ summary: 'ok', artifact: null }); }
  }

  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, null);
  agent._createLLMClient = (config) => new EmptyClient();

  await agent.startPlan('Test task');
  
  if (!agent.currentPlan) throw new Error('no plan created');
  for (const step of agent.currentPlan.steps) {
    if (!step.type || !step.description || typeof step.index !== 'number') {
      throw new Error(`step missing fields: ${JSON.stringify(step)}`);
    }
  }
});

await check('if LLM returns empty response, plan is created with fallback single step', async () => {
  const { AgentOrchestrator } = await import('../src/orchestrator/AgentOrchestrator.js');

  class EmptyClient {
    constructor() {}
    getConfig() { return {}; }
    async *generateStream(_ctx) { yield ''; } // empty response
  }

  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, null);
  agent._createLLMClient = (config) => new EmptyClient();

  await agent.startPlan('Test fallback');
  
  if (!agent.currentPlan) throw new Error('no plan created even with empty response');
  assert.ok(agent.currentPlan.steps.length >= 1, 'should have at least one fallback step');
});

if (failures > 0) process.exit(1);
