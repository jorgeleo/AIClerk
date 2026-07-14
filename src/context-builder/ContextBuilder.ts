import { Plan, PlanStep } from '../state-manager/PlanModel';

const MAX_ARTIFACTS_IN_CONTEXT = 5;

/** Optional config for context building. */
export interface ContextOptions {
  /** Override the default number of recent artifacts to include (default: 5). */
  maxArtifactsInContext?: number;
}

/** Build a prompt context array for a given step of a plan. */
export function buildContext(plan: Plan, stepIndex: number): string[];
/** Overloaded version accepting an optional ContextOptions object. */
export function buildContext(plan: Plan, stepIndex: number, options?: ContextOptions): string[];
export function buildContext(plan: Plan, stepIndex: number, _options?: ContextOptions): string[] {
  const messages: string[] = [];

  // Include the task description as the first message (always).
  messages.push(`Task: ${plan.taskDescription}`);

  // Summarize steps already completed.
  for (let i = 0; i < stepIndex; i++) {
    const s = plan.steps[i];
    if (!s) continue;
    if (s.status === 'done' && s.resultSummary) {
      messages.push(`[Step ${s.index}] Done — ${s.resultSummary}`);
    } else if (s.status === 'failed') {
      messages.push(`[Step ${s.index}] Failed — ${s.resultSummary || '(no details)'}`);
    }
  }

  // Include recent artifacts (pruned if history is long).
  const maxArtifacts = _options?.maxArtifactsInContext ?? MAX_ARTIFACTS_IN_CONTEXT;
  const recentSteps = plan.steps.slice(
    Math.max(0, stepIndex - maxArtifacts),
    stepIndex,
  );
  for (const s of recentSteps) {
    if (!s.artifactPath) continue;
    messages.push(`[Artifact] ${s.artifactPath}: ${s.resultSummary || '(content)'}`);
  }

  // The current step description is always last so the LLM acts on it immediately.
  const current = plan.steps.find((s) => s.index === stepIndex);
  if (current) {
    messages.push(`[Current] ${current.description} (${current.type})`);
  }

  return messages;
}
