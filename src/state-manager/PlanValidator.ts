// Task B2: PlanValidator — validates plan structure before saving
export { type StepType, type StepStatus, type PlanStep, type Plan } from './PlanModel.js';
export { createPlan, createPlanFromJson } from './PlanModel.js';

/** All valid step types per the design spec. */
const VALID_STEP_TYPES = new Set(['plan', 'code-gen', 'test-run', 'review', 'refactor']);

/** All valid step statuses per the design spec. */
const VALID_STEP_STATUSES = new Set(['pending', 'in-progress', 'done', 'failed']);

/** Check whether a type string is one of the allowed values. */
export function isStepTypeValid(type: unknown): boolean {
  return typeof type === 'string' && VALID_STEP_TYPES.has(type);
}

/** Check whether a status string is one of the allowed values. */
export function isStepStatusValid(status: unknown): boolean {
  return typeof status === 'string' && VALID_STEP_STATUSES.has(status);
}

/** Validate that a plan object has all required fields with correct types. */
export function isValidPlan(plan: Record<string, unknown>): boolean {
  // Required top-level fields
  if (!plan.id || typeof plan.id !== 'string') return false;

  const steps = plan.steps as Array<Record<string, unknown>> | undefined;
  if (steps && !Array.isArray(steps)) return false;

  // Validate each step (if any)
  for (const step of steps ?? []) {
    if (!isStepTypeValid(step.type)) return false;
    if (!isStepStatusValid(step.status)) return false;
  }

  return true;
}
