"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentOrchestrator = exports.FailingStateManager = exports.MockStateManager = exports.ModelSelector = void 0;
const PlanModel_1 = require("../state-manager/PlanModel");
const ModelSelector_1 = require("./ModelSelector");
// Re-export for convenience in tests.
exports.ModelSelector = ModelSelector_1.ModelSelector;
const ResponseParser_1 = require("./ResponseParser");
const ContextBuilder_1 = require("../context-builder/ContextBuilder");
const LLMClientFactory_1 = require("../llm-client/LLMClientFactory");
// --- Mock state managers for tests ---
/** A mock state manager that stores the last saved plan in memory. */
class MockStateManager {
    constructor() {
        this.savedPlan = null;
        this.savedCheckpoint = null;
    }
    loadPlan() { return this.savedPlan ?? this.initialPlan; }
    savePlan(_dir, plan) { this.savedPlan = plan; }
    saveCheckpoint(_dir, data) { this.savedCheckpoint = data; }
}
exports.MockStateManager = MockStateManager;
/** A mock state manager that always throws in savePlan (failure path tests). */
class FailingStateManager extends MockStateManager {
    constructor() { super(); }
    savePlan(_dir, _plan) { throw new Error('simulated LLM failure'); }
}
exports.FailingStateManager = FailingStateManager;
// --- Main orchestrator with error handling ---
/** The core orchestration loop. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
class AgentOrchestrator {
    constructor(context, chatView, stateManager, modelSelector) {
        this._running = false;
        this.currentPlan = null;
        this._context = context;
        this._chatView = chatView;
        this._stateManager = stateManager ?? null;
        this._modelSelector = modelSelector ?? new exports.ModelSelector({ autoSwitch: true });
    }
    async startPlan(taskDescription) {
        const plan = (0, PlanModel_1.createPlan)('plan-' + Date.now(), taskDescription);
        // Call LLM to generate steps for this task.
        await this.generateSteps(plan, taskDescription);
        plan.status = 'executing';
        this.currentPlan = plan;
        this._chatView.show(`Plan created: "${taskDescription}" with ${plan.steps.length} step(s)`);
    }
    stop() { this._running = false; }
    dispose() { this.stop(); }
    /** Build checkpoint data after completing a step. */
    buildCheckpoint(plan, stepIndex, artifact) {
        const history = [];
        if (artifact) {
            history.push({ index: stepIndex, artifactPath: artifact });
        }
        return { planId: plan.id, stepIndex, history };
    }
    /** Call the LLM once and parse response. */
    async callLLM(context, model) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const client = this._createLLMClient({ provider: 'ollama', baseUrl: '', model });
        let responseText = '';
        for await (const chunk of client.generateStream(context)) {
            responseText += chunk;
        }
        return (0, ResponseParser_1.parseAgentResponse)(responseText);
    }
    /** Try LLM call once, retry with stricter prompt if first attempt fails to produce valid JSON. */
    async tryWithRetry(context, model) {
        const result = await this.callLLM(context, model);
        if (result)
            return result;
        // Retry with a stricter prompt asking for pure JSON output.
        const strictContext = { messages: [{ role: 'user', content: 'Respond with ONLY valid JSON. No markdown, no explanation.' }] };
        return this.callLLM(strictContext, model);
    }
    /** Ask the LLM to generate steps for a given task description. */
    async generateSteps(plan, taskDescription) {
        const prompt = this.buildPlanningPrompt(taskDescription);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let client;
        try {
            client = this._createLLMClient({ provider: 'ollama', baseUrl: '', model: 'planner-heavy' });
        }
        catch (_err) { /* LLM unavailable — fallback below */ }
        if (client) {
            let responseText = '';
            for await (const chunk of client.generateStream({ messages: [{ role: 'user', content: prompt }] })) {
                responseText += chunk;
            }
            const parsed = (0, ResponseParser_1.parseAgentResponse)(responseText);
            if (parsed && Array.isArray(parsed.steps)) {
                plan.steps = parsed.steps;
                return;
            }
        }
        // Fallback: single step.
        plan.steps.push({ index: 0, type: 'plan', description: taskDescription, status: 'pending' });
    }
    /** Create an LLM client (overridable for tests). */
    _createLLMClient(config) {
        return (0, LLMClientFactory_1.createLLMClient)(config);
    }
    /** Build the prompt used when asking the LLM to generate plan steps. */
    buildPlanningPrompt(taskDescription) {
        return (`You are a planning agent. The user wants to accomplish:\n\n"${taskDescription}"\n\n` +
            'Generate 3-5 concrete steps as JSON. Each step must have "type", "description", and "index" fields.\n' +
            'Types: plan, code-gen, test-run, review, refactor.\n' +
            'Respond with only a JSON array of steps.');
    }
    /** Execute the next pending step of a plan (core loop, with error handling). */
    async executeNextStep(plan) {
        try {
            const nextStep = plan.getPendingStep();
            if (!nextStep)
                throw new Error('No pending steps to execute');
            if (this._running === false)
                this._running = true;
            // Step 1 — Select model for this step.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const selectedModel = this._modelSelector.selectFor(nextStep.type);
            // Step 2 — Build context (plan summary + recent artifacts).
            (0, ContextBuilder_1.buildContext)(plan, nextStep.index);
            // Step 3 — Call LLM client (with retry on parse failure).
            let responseText = '';
            let parsed = await this.tryWithRetry({ messages: [] }, selectedModel.model);
            if (!parsed)
                throw new Error('LLM returned unparseable response after retries');
            // Step 5 — Update step status, artifact reference, and plan progress.
            const resultSummary = parsed.summary ?? 'completed';
            const artifactPath = parsed.artifact ?? null;
            nextStep.status = 'done';
            plan.currentStepIndex = nextStep.index;
            nextStep.resultSummary = resultSummary;
            nextStep.artifactPath = artifactPath;
            // Check if all steps are done and transition plan status.
            if (!plan.steps.some(s => s.status === 'pending')) {
                plan.status = 'completed';
            }
            // Step 6 — Persist state via injected StateManager (if present).
            if (this._stateManager) {
                this._stateManager.savePlan('out', plan);
                // Save checkpoint after successful step completion.
                try {
                    const cp = this.buildCheckpoint(plan, nextStep.index, artifactPath);
                    this._stateManager.saveCheckpoint('out', cp);
                }
                catch (_err) { /* best-effort; don't fail the whole step */ }
            }
            const artifactMsg = parsed.artifact ? `Artifact: ${parsed.artifact}` : '';
            // Notify chat view with result and artifact path.
            this._chatView.show(`${artifactMsg} Done.`, artifactPath);
            return { status: 'completed', message: `${artifactMsg} Done.`, artifactPath };
        }
        catch (err) {
            // Log errors to VS Code output channel for debugging.
            if (!this._context || !this._context.logError) {
                console.error('Agent error:', err);
            }
            else {
                this._context.logError(String(err));
            }
            return { status: 'failed', message: `Step failed: ${String(err)}`, artifactPath: null };
        }
    }
}
exports.AgentOrchestrator = AgentOrchestrator;
//# sourceMappingURL=AgentOrchestrator.js.map