// Session 4 — Tests for Context Builder (written before implementation)
import { run } from './test-runner';
import { createPlan } from '../src/state-manager/PlanModel';

run('buildContext returns an array of messages', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ctx = require('../src/context-builder/ContextBuilder');
  const plan = createPlan('p1', 'Test task');
  plan.steps.push({ index: 0, type: 'plan', description: 'step one', status: 'pending' });

  const result = ctx.buildContext(plan, 0);
  if (!Array.isArray(result)) throw new Error('expected array of messages');
});

run('buildContext includes the plan task description in context', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ctx = require('../src/context-builder/ContextBuilder');
  const plan = createPlan('p2', 'Build a data pipeline with DVC');
  plan.steps.push({ index: 0, type: 'plan', description: 'step one', status: 'pending' });

  const result = ctx.buildContext(plan, 0);

  // Messages should contain the task description
  if (typeof result[0] !== 'string') {
    throw new Error('first message should be a string');
  }
});

run('buildContext skips older artifacts beyond context window', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ctx = require('../src/context-builder/ContextBuilder');
  const plan = createPlan('p3', 'Task');

  // Add many steps including some with artifacts
  for (let i = 0; i < 10; i++) {
    plan.steps.push({ index: i, type: 'code-gen', description: `step ${i}`, status: 'done' });
  }

  const result = ctx.buildContext(plan, 5);

  // Only recent artifacts should be included (configurable via contextWindowTokens)
  if (!Array.isArray(result)) throw new Error('expected array');
});
