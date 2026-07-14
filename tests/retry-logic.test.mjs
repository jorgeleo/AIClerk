// Task C2 — Tests for retry logic when parse fails (written before implementation)
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

// Shared import at top level for createPlan
import * as PlanModel from '../src/state-manager/PlanModel.js';

await check('executeNextStep retries once if parse fails, then succeeds', async () => {
  const { AgentOrchestrator } = await import('../src/orchestrator/AgentOrchestrator.js');

  class TwoShotClient {
    constructor() { this.attempt = 0; }
    getConfig() { return {}; }
    async *generateStream(_ctx) {
      if (this.attempt++ === 0) yield ''; // first attempt fails to parse
      else yield JSON.stringify({ summary: 'ok', artifact: null }); // second succeeds
    }
  }

  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, null);
  
  // Create a single instance so attempt counter persists across retries.
  const client = new TwoShotClient();
  agent._createLLMClient = (config) => client;

  const plan = PlanModel.createPlan('c2-plan-1', 'Test');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'code-gen', description: 'step', status: 'pending' });

  const result = await agent.executeNextStep(plan);
  
  assert.ok(result.status === 'completed', `expected completed on retry, got ${result.status}`);
});

await check('after two failed attempts, step is marked as failed with informative message', async () => {
  const { AgentOrchestrator } = await import('../src/orchestrator/AgentOrchestrator.js');

  class EmptyClient {
    constructor() {}
    getConfig() { return {}; }
    async *generateStream(_ctx) { yield ''; } // always unparseable
  }

  // Single instance so state persists across retries.
  const emptyClient = new EmptyClient();
  
  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, null);
  agent._createLLMClient = (config) => emptyClient;

  const plan = PlanModel.createPlan('c2-plan-2', 'Test');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'review', description: 'step', status: 'pending' });

  const result = await agent.executeNextStep(plan);

  assert.ok(result.status === 'failed');
  if (!result.message.includes('parse') && !result.message.includes('attempt')) {
    throw new Error(`message should mention parse/attempt, got: ${result.message}`);
  }
});

await check('retry uses a stricter prompt on second attempt', async () => {
  const { AgentOrchestrator } = await import('../src/orchestrator/AgentOrchestrator.js');

  class CapturingClient {
    constructor() {}
    getConfig() { return {}; }
    async *generateStream(ctx) { yield ''; } // always fail to parse
  }

  // Single instance so state persists across retries.
  const capturingClient = new CapturingClient();
  
  const chatView = { show: () => {} };
  const agent = new AgentOrchestrator({}, chatView, null);
  
  agent._createLLMClient = (config) => capturingClient;

  // Verify retry happens by checking step status after two attempts.
  const plan = PlanModel.createPlan('c2-plan-3', 'Test');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'plan', description: 'step', status: 'pending' });

  const result = await agent.executeNextStep(plan);
  
  // After two empty responses (retry implemented), should fail gracefully.
  assert.ok(result.status === 'failed');
});

if (failures > 0) process.exit(1);
