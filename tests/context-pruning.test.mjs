// Task 2: Context Pruning in ContextBuilder (§10 Future)
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await check('with ≤10 artifacts in history, all are included in context', async () => {
  const { buildContext } = await import('../src/context-builder/ContextBuilder.js');
  
  // Create a plan with 8 steps (all done), asking about step 9.
  const steps = Array.from({ length: 9 }, (_, i) => ({
    index: i, type: 'code-gen', description: `step ${i}`,
    status: i < 8 ? 'done' : 'pending', artifactPath: `/tmp/a${i}.txt`, resultSummary: `result ${i}`
  }));
  
  const plan = { id: 'p1', createdAt: new Date().toISOString(), status: 'executing', taskDescription: 'do stuff', currentStepIndex: 8, steps };
  const ctx = buildContext(plan, 9);

  // Should include the task description
  assert.ok(ctx.some(m => m.startsWith('Task:')), 'missing task description');

  // All done steps should appear as summaries
  const stepSummaries = ctx.filter(m => /^\[Step \d+]\s/.test(m));
  assert.ok(stepSummaries.length >= 8, `expected ~8 step summaries but got ${stepSummaries.length}`);
});

await check('with >10 artifacts, only last N most recent are kept in artifact section', async () => {
  const { buildContext } = await import('../src/context-builder/ContextBuilder.js');
  
  // Create a plan with 20 steps (all done), asking about step 21.
  const steps = Array.from({ length: 22 }, (_, i) => ({
    index: i, type: 'code-gen', description: `step ${i}`,
    status: i < 21 ? 'done' : 'pending', artifactPath: `/tmp/a${i}.txt`, resultSummary: `result ${i}`
  }));
  
  const plan = { id: 'p1', createdAt: new Date().toISOString(), status: 'executing', taskDescription: 'do stuff', currentStepIndex: 21, steps };
  const ctx = buildContext(plan, 22);

  // Count artifact messages — the recentSteps slice should only include last N artifacts (default MAX_ARTIFACTS_IN_CONTEXT=5)
  const artifactMessages = ctx.filter(m => /^\[Artifact]\s/.test(m));
  assert.ok(artifactMessages.length <= 6, `expected ≤6 artifact messages (recent steps), got ${artifactMessages.length}`);

  // The most recent artifacts should be present
  assert.ok(ctx.some(m => m.includes('a18.txt')), 'should include recent artifact a18');
  assert.ok(ctx.some(m => m.includes('a20.txt')), 'should include recent artifact a20');
});

await check('with maxArtifactsInContext config override, that count is respected', async () => {
  const { buildContext } = await import('../src/context-builder/ContextBuilder.js');
  
  // Create plan with 10 steps done.
  const steps = Array.from({ length: 11 }, (_, i) => ({
    index: i, type: 'code-gen', description: `step ${i}`,
    status: i < 10 ? 'done' : 'pending', artifactPath: `/tmp/a${i}.txt`, resultSummary: `result ${i}`
  }));
  
  const plan = { id: 'p1', createdAt: new Date().toISOString(), status: 'executing', taskDescription: 'do stuff', currentStepIndex: 10, steps };

  // With custom max of 3 passed via optional config argument
  const ctxLimited = buildContext(plan, 11, { maxArtifactsInContext: 3 });
  const artifactsLimited = ctxLimited.filter(m => /^\[Artifact]\s/.test(m));

  assert.ok(artifactsLimited.length <= 4, `expected ≤4 artifact messages with limit=3, got ${artifactsLimited.length}`);
});

await check('plan summary and step description are never pruned', async () => {
  const { buildContext } = await import('../src/context-builder/ContextBuilder.js');
  
  // Create a plan with many steps: 29 done + step at index 30 as current.
  const steps = Array.from({ length: 31 }, (_, i) => ({
    index: i, type: 'code-gen', description: `step ${i}`,
    status: i < 30 ? 'done' : 'pending', artifactPath: `/tmp/a${i}.txt`, resultSummary: `result ${i}`
  }));
  
  const plan = { id: 'p1', createdAt: new Date().toISOString(), status: 'executing', taskDescription: 'my big task', currentStepIndex: 30, steps };
  // Ask about step 30 which exists and is pending (the "current" step).
  const ctx = buildContext(plan, 30);

  // Task description must be present (never pruned)
  assert.ok(ctx.some(m => m.includes('my big task')), 'task description was pruned!');

  // Current step description must be present (never pruned)
  assert.ok(ctx.some(m => m.includes('[Current]')), 'current step [Current] block was pruned!');
});

if (failures > 0) process.exit(1);
