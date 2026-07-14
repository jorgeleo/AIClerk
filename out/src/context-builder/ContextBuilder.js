"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildContext = buildContext;
const MAX_ARTIFACTS_IN_CONTEXT = 5;
function buildContext(plan, stepIndex, _options) {
    const messages = [];
    // Include the task description as the first message (always).
    messages.push(`Task: ${plan.taskDescription}`);
    // Summarize steps already completed.
    for (let i = 0; i < stepIndex; i++) {
        const s = plan.steps[i];
        if (!s)
            continue;
        if (s.status === 'done' && s.resultSummary) {
            messages.push(`[Step ${s.index}] Done — ${s.resultSummary}`);
        }
        else if (s.status === 'failed') {
            messages.push(`[Step ${s.index}] Failed — ${s.resultSummary || '(no details)'}`);
        }
    }
    // Include recent artifacts (pruned if history is long).
    const maxArtifacts = _options?.maxArtifactsInContext ?? MAX_ARTIFACTS_IN_CONTEXT;
    const recentSteps = plan.steps.slice(Math.max(0, stepIndex - maxArtifacts), stepIndex);
    for (const s of recentSteps) {
        if (!s.artifactPath)
            continue;
        messages.push(`[Artifact] ${s.artifactPath}: ${s.resultSummary || '(content)'}`);
    }
    // The current step description is always last so the LLM acts on it immediately.
    const current = plan.steps.find((s) => s.index === stepIndex);
    if (current) {
        messages.push(`[Current] ${current.description} (${current.type})`);
    }
    return messages;
}
//# sourceMappingURL=ContextBuilder.js.map