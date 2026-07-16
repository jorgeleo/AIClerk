import * as assert from 'node:assert';
import { createPlan } from '../src/state-manager/PlanModel';
import { AgentOrchestrator } from '../src/orchestrator/AgentOrchestrator';
import { TtsrManager } from '../src/stream-abort-rules/TtsrManager';
import { createOllamaClient } from '../src/llm-client/OllamaClient';
import { createLMStudioClient } from '../src/llm-client/LMStudioClient';

let failures = 0;

async function check(name: string, test: () => void | Promise<void>): Promise<void> {
  try {
    await test();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures += 1;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`  ✗ ${name} — ${message}`);
  }
}

async function testRegistration(): Promise<void> {
  await check('rules register with one compiled regular expression', () => {
    const manager = new TtsrManager();
    const input = /as\s+any/g;
    manager.registerRule('no-any', { regexPattern: input, scope: ['text'] });
    assert.strictEqual(manager.hasRule('no-any'), true);
    assert.strictEqual(manager.getRules().length, 1);
    assert.notStrictEqual(manager.getRules()[0].regexPattern, input);
  });
  await check('invalid regular expressions fail during registration', () => {
    const manager = new TtsrManager();
    assert.throws(() => manager.registerRule('broken', {
      regexPattern: '[', scope: ['text'],
    }), /regular expression|regex/i);
  });
}

async function testMatching(): Promise<void> {
  await check('rules match text accumulated across delta boundaries', () => {
    const manager = new TtsrManager();
    manager.registerRule('no-any', { regexPattern: /as\s+any/g, scope: ['text'] });
    assert.deepStrictEqual(manager.checkDelta('value as', 'text'), []);
    assert.deepStrictEqual(manager.checkDelta(' any', 'text'), ['no-any']);
    manager.resetBuffer();
    assert.deepStrictEqual(manager.checkDelta('as any', 'text'), ['no-any']);
  });
  await check('scope prevents text rules from matching thinking deltas', () => {
    const manager = new TtsrManager();
    manager.registerRule('text-only', { regexPattern: /secret/, scope: ['text'] });
    assert.deepStrictEqual(manager.checkDelta('secret', 'thinking'), []);
    assert.deepStrictEqual(manager.checkDelta('secret', 'text'), ['text-only']);
  });
  await check('overlapping rules are returned once in registration order', () => {
    const manager = new TtsrManager();
    manager.registerRule('first', { regexPattern: /bad/, scope: ['text'] });
    manager.registerRule('second', { regexPattern: /bad code/, scope: ['text'] });
    assert.deepStrictEqual(manager.checkDelta('bad code', 'text'), ['first', 'second']);
  });
}

async function testRepeatGating(): Promise<void> {
  await check('once rules stay gated across buffer resets', () => {
    const manager = new TtsrManager();
    manager.registerRule('once', { regexPattern: /bad/, scope: ['text'], repeatMode: 'once' });
    assert.deepStrictEqual(manager.checkDelta('bad', 'text'), ['once']);
    manager.markInjected(['once']);
    manager.resetBuffer(1);
    assert.deepStrictEqual(manager.checkDelta('bad', 'text'), []);
  });
  await check('every-N rules fire again only after their turn gap', () => {
    const manager = new TtsrManager();
    manager.registerRule('periodic', {
      regexPattern: /bad/, scope: ['text'], repeatMode: 'every_2',
    });
    assert.deepStrictEqual(manager.checkDelta('bad', 'text'), ['periodic']);
    manager.markInjected(['periodic']);
    manager.resetBuffer(1);
    assert.deepStrictEqual(manager.checkDelta('bad', 'text'), []);
    manager.resetBuffer(2);
    assert.deepStrictEqual(manager.checkDelta('bad', 'text'), ['periodic']);
  });
}

async function testPathGating(): Promise<void> {
  await check('precompiled globs gate rules by touched file path', () => {
    const manager = new TtsrManager();
    manager.registerRule('typescript', {
      regexPattern: /unsafe/, scope: ['text'], globs: ['src/**/*.ts'],
    });
    assert.deepStrictEqual(manager.checkDelta('unsafe', 'text', ['src/a.js']), []);
    manager.resetBuffer();
    assert.deepStrictEqual(manager.checkDelta('unsafe', 'text', ['src/a.ts']), ['typescript']);
    manager.resetBuffer();
    assert.deepStrictEqual(manager.checkDelta('unsafe', 'text'), []);
  });
  await check('basename globs match files in nested directories', () => {
    const manager = new TtsrManager();
    manager.registerRule('typescript', {
      regexPattern: /unsafe/, scope: ['text'], globs: ['*.ts'],
    });
    assert.deepStrictEqual(manager.checkDelta('unsafe', 'text', ['deep/a.ts']), ['typescript']);
  });
}

async function testMemorySafety(): Promise<void> {
  await check('each stream buffer keeps only its configured tail', () => {
    const manager = new TtsrManager({ maxBufferBytes: 8 });
    manager.checkDelta('1234567890', 'text');
    assert.strictEqual(manager.getBufferText('text'), '34567890');
    assert.strictEqual(manager.totalBufferBytes, 8);
  });
  await check('buffer limits count UTF-8 bytes without splitting characters', () => {
    const manager = new TtsrManager({ maxBufferBytes: 5 });
    manager.checkDelta('ééé', 'text');
    assert.strictEqual(manager.getBufferText('text'), 'éé');
    assert.strictEqual(manager.totalBufferBytes, 4);
  });
  await check('global budget prunes the oldest buffer first', () => {
    const manager = new TtsrManager({ maxBufferBytes: 10, maxTotalBytes: 12 });
    manager.checkDelta('abcdefghij', 'text');
    manager.checkDelta('1234567890', 'thinking');
    assert.ok(manager.totalBufferBytes <= 12);
    assert.strictEqual(manager.getBufferText('thinking'), '1234567890');
    assert.ok(manager.getBufferText('text').length < 10);
  });
  await check('a rule can inspect a smaller tail than the stream cap', () => {
    const manager = new TtsrManager({ maxBufferBytes: 20 });
    manager.registerRule('small', {
      regexPattern: /abcde/, scope: ['text'], maxBufferBytes: 4,
    });
    assert.deepStrictEqual(manager.checkDelta('abcde', 'text'), []);
  });
}

async function testInjectionText(): Promise<void> {
  await check('injection text lists every matched rule', () => {
    const manager = new TtsrManager();
    assert.strictEqual(
      manager.buildInjectionText(['no-any', 'no-url']),
      'RULE INJECTION:\n- no-any\n- no-url',
    );
  });
}

async function testOrchestratorRetry(): Promise<void> {
  await check('orchestrator aborts, injects, and retries a matched stream', async () => {
    const manager = new TtsrManager();
    manager.registerRule('no-forbidden', {
      regexPattern: /forbidden/, scope: ['text'], repeatMode: 'once',
    });
    const contexts: unknown[] = [];
    let calls = 0;
    let firstSignalWasAborted = false;
    const client = makeRetryClient(contexts, () => { calls += 1; return calls; },
      (aborted) => { firstSignalWasAborted = aborted; });
    const agent = makeAgent(manager, client);
    const result = await agent.executeNextStep(makePlan());
    assert.strictEqual(result.status, 'completed');
    assert.strictEqual(calls, 2);
    assert.strictEqual(firstSignalWasAborted, true);
    const retryContext = contexts[1] as Array<string | { role: string; content: string }>;
    assert.deepStrictEqual(retryContext.at(-1), {
      role: 'system', content: 'RULE INJECTION:\n- no-forbidden',
    });
  });
}

async function testDormantOrchestratorRule(): Promise<void> {
  await check('a dormant rule completes without aborting or injecting context', async () => {
    const manager = new TtsrManager();
    manager.registerRule('never-matches', { regexPattern: /never/, scope: ['text'] });
    let calls = 0;
    const client = {
      async *generateStream() {
        calls += 1;
        yield JSON.stringify({ summary: 'clean' });
      },
    };
    const result = await makeAgent(manager, client).executeNextStep(makePlan());
    assert.strictEqual(result.status, 'completed');
    assert.strictEqual(calls, 1);
  });
}

async function testClientCancellation(): Promise<void> {
  await check('HTTP streaming clients pass the orchestrator abort signal to fetch', async () => {
    const originalFetch = globalThis.fetch;
    const receivedSignals: Array<AbortSignal | null | undefined> = [];
    globalThis.fetch = (async (_input, init) => {
      receivedSignals.push(init?.signal);
      throw new Error('expected test stop');
    }) as typeof fetch;
    try {
      const config = { provider: 'ollama', baseUrl: 'http://local', model: 'test' } as const;
      const controller = new AbortController();
      await assert.rejects(createOllamaClient(config).generateStream({}, controller.signal).next());
      const studioConfig = { ...config, provider: 'lm-studio' } as const;
      await assert.rejects(createLMStudioClient(studioConfig).generateStream({}, controller.signal).next());
      assert.deepStrictEqual(receivedSignals, [controller.signal, controller.signal]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}

async function testClientInjectionSerialization(): Promise<void> {
  await check('HTTP clients serialize an injected system message from array context', async () => {
    const originalFetch = globalThis.fetch;
    const bodies: string[] = [];
    globalThis.fetch = (async (_input, init) => {
      bodies.push(String(init?.body));
      return { ok: false, status: 500, text: async () => 'stop' } as Response;
    }) as typeof fetch;
    const context = ['original', { role: 'system', content: 'RULE INJECTION:\n- safe' }];
    try {
      const config = { provider: 'ollama', baseUrl: 'http://local', model: 'test' } as const;
      await assert.rejects(createOllamaClient(config).generateStream(context).next());
      await assert.rejects(createLMStudioClient({ ...config, provider: 'lm-studio' })
        .generateStream(context).next());
      assert.match(bodies[0], /original.*RULE INJECTION/);
      assert.match(bodies[1], /"role":"system".*RULE INJECTION/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}

function makeRetryClient(
  contexts: unknown[],
  nextCall: () => number,
  recordAbort: (aborted: boolean) => void,
): unknown {
  return {
    async *generateStream(context: unknown, signal?: AbortSignal) {
      contexts.push(context);
      if (nextCall() === 1) {
        try { yield 'forbidden'; } finally { recordAbort(signal?.aborted ?? false); }
        return;
      }
      yield JSON.stringify({ summary: 'fixed' });
    },
  };
}

function makeAgent(manager: TtsrManager, client: unknown): AgentOrchestrator {
  const chatView = { show: () => {}, showPlanOverview: () => {} };
  const agent = new AgentOrchestrator({} as any, chatView, undefined, undefined,
    undefined, undefined, manager);
  agent._mockLLMClient = client;
  return agent;
}

function makePlan() {
  const plan = createPlan('ttsr-plan', 'Avoid forbidden output');
  plan.status = 'executing';
  plan.steps.push({ index: 0, type: 'code-gen', description: 'write code', status: 'pending' });
  return plan;
}

async function main(): Promise<void> {
  await testRegistration();
  await testMatching();
  await testRepeatGating();
  await testPathGating();
  await testMemorySafety();
  await testInjectionText();
  await testOrchestratorRetry();
  await testDormantOrchestratorRule();
  await testClientCancellation();
  await testClientInjectionSerialization();
  if (failures > 0) process.exitCode = 1;
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
