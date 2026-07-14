// Session 2 — Task 1.1: Tests for Plan Model (written before implementation)
import { run } from './test-runner';
import { Plan, createPlan, createPlanFromJson, PlanStep } from '../src/state-manager/PlanModel';

run('createPlan creates a valid plan with defaults', () => {
  const plan = createPlan('uuid-1', 'Build a feature');

  if (!plan.id) throw new Error('id must be set');
  if (plan.taskDescription !== 'Build a feature')
    throw new Error(`taskDescription mismatch: ${plan.taskDescription}`);
  if (!plan.createdAt || typeof plan.createdAt !== 'string')
    throw new Error('createdAt should be an ISO string');
  if (plan.status !== 'planning' as const)
    throw new Error('initial status must be planning');

  // Steps array is initialized empty
  if (!Array.isArray(plan.steps))
    throw new Error('steps must be an array');
});

run('createPlan returns a plain object with all required fields', () => {
  const plan = createPlan('uuid-2', 'Task description');
  const keys = ['id', 'createdAt', 'status', 'taskDescription', 'currentStepIndex', 'steps'];

  for (const key of keys) {
    if (!(key in plan)) throw new Error(`missing field: ${key}`);
  }
});

run('getPendingStep returns first pending step or undefined when none', () => {
  const plan = createPlan('uuid-3', 'Task');
  plan.status = 'executing' as const;

  // No steps yet — should return undefined (or null)
  if (plan.getPendingStep() !== undefined)
    throw new Error('expected undefined when no pending step exists');

  // Add a done step then a pending one
  plan.steps.push({ index: 0, type: 'plan', description: 'step 1', status: 'done' });
  plan.steps.push({ index: 1, type: 'code-gen', description: 'step 2', status: 'pending' });

  const pending = plan.getPendingStep();
  if (!pending) throw new Error('getPendingStep should return a step');
  if (pending.description !== 'step 2')
    throw new Error(`expected "step 2", got "${pending.description}"`);
});

run('createPlanFromJson restores a serialized plan', () => {
  const original = createPlan('uuid-4', 'Round-trip test');
  // Add a step to make the round trip meaningful
  original.steps.push({ index: 0, type: 'plan', description: 'first step', status: 'done' });

  const json = JSON.stringify(original);
  const restored = createPlanFromJson(json);

  if (restored.id !== 'uuid-4') throw new Error('id mismatch after round-trip');
});
