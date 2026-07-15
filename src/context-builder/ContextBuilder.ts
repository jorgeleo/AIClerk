import { Plan, PlanStep } from '../state-manager/PlanModel';

const MAX_ARTIFACTS_IN_CONTEXT = 5;
const DEFAULT_MAX_DETAILED_SUMMARY_STEPS = 10;

/** Prune old completed steps into a compact summary line. */
export function buildSummarizedHistory(plan: Plan, limit: number): string[] {
  const completed = plan.steps.filter((s) => s.status === 'done');
  if (completed.length <= limit) return completed.map(stepToSummaryLine);

  // Only keep the last `limit` steps verbatim; summarize earlier ones.
  const recent = completed.slice(-limit);
  const prunedCount = completed.length - limit;

  const lines: string[] = [];
  if (prunedCount > 0) {
    const firstIdx = completed[0].index;
    const lastPruned = completed[completed.length - limit - 1].index;
    lines.push(
      `[Context] Steps ${firstIdx}–${lastPruned}: pruned (${prunedCount} steps summarized in artifacts)`,
    );
  }
  for (const s of recent) {
    lines.push(stepToSummaryLine(s));
  }
  return lines;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any, no-inner-declarations
  function stepToSummaryLine(s: PlanStep): string {
    if (s.status === 'done') return s.resultSummary ? `[Step ${s.index}] Done — ${s.resultSummary}` : `[Step ${s.index}] Done`;
    if (s.status === 'failed') return `[Step ${s.index}] Failed`;
    return `[Step ${s.index}] In progress`;
  }
}

/** Optional config for context building. */
export interface ContextOptions {
  /** Override the default number of recent artifacts to include (default: 5). */
  maxArtifactsInContext?: number;
  /** Max completed steps included verbatim in summary before pruning kicks in. */
  maxDetailedSummarySteps?: number;
}

/** Build a prompt context array for a given step of a plan. */
export function buildContext(plan: Plan, stepIndex: number): string[];
/** Overloaded version accepting an optional ContextOptions object. */
export function buildContext(plan: Plan, stepIndex: number, options?: ContextOptions): string[];
export function buildContext(plan: Plan, stepIndex: number, _options?: ContextOptions): string[] {
  const messages: string[] = [];

  // Include the task description as the first message (always).
  messages.push(`Task: ${plan.taskDescription}`);

  // Summarize completed steps (with pruning when plan is long — I4).
  const limit = _options?.maxDetailedSummarySteps ?? DEFAULT_MAX_DETAILED_SUMMARY_STEPS;
  messages.push(...buildSummarizedHistory(plan, limit));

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
