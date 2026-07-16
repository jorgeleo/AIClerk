"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentOrchestrator = exports.FailingStateManager = exports.MockStateManager = exports.ModelSelector = void 0;
const PlanModel_1 = require("../state-manager/PlanModel");
const StateManager_1 = require("../state-manager/StateManager");
const ModelSelector_1 = require("./ModelSelector");
// Re-export for convenience in tests.
exports.ModelSelector = ModelSelector_1.ModelSelector;
const ResponseParser_1 = require("./ResponseParser");
const ContextBuilder_1 = require("../context-builder/ContextBuilder");
const LLMClientFactory_1 = require("../llm-client/LLMClientFactory");
function appendSystemMessage(context, content) {
    const systemMessage = { role: 'system', content };
    if (Array.isArray(context))
        return [...context, systemMessage];
    if (Array.isArray(context?.messages)) {
        return { ...context, messages: [...context.messages, systemMessage] };
    }
    if (typeof context === 'string') {
        return { messages: [{ role: 'user', content: context }, systemMessage] };
    }
    return { messages: [systemMessage] };
}
function isAbortError(error, controller) {
    return controller.signal.aborted || error?.name === 'AbortError';
}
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
    getDir() { return ''; }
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
    constructor(context, chatView, stateManager, modelSelector, config, smDir, // Workspace directory for real StateManager (Task 10).
    ttsrManager) {
        this._running = false;
        // Test injectable mock client.
        this._mockLLMClient = null;
        this.currentPlan = null;
        this._context = context;
        this._chatView = chatView;
        if (smDir) {
            // Production path: create real StateManager.
            this._stateManager = new StateManager_1.StateManager(smDir);
        }
        else {
            this._stateManager = (stateManager ?? null);
        }
        this._config = config;
        this._ttsrManager = ttsrManager;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const selector = modelSelector ?? new exports.ModelSelector({ autoSwitch: true });
        if (config?.modelSelection?.customCoder) {
            selector.customPlanner = config.modelSelection.customCoder;
        }
        if (config?.modelSelection?.customInline) {
            selector.customInline = config.modelSelection.customInline;
        }
        this._modelSelector = selector;
    }
    async startPlan(taskDescription) {
        const plan = (0, PlanModel_1.createPlan)('plan-' + Date.now(), taskDescription);
        // Step A — generate steps via LLM.
        await this.generateSteps(plan, taskDescription);
        plan.status = 'executing';
        this.currentPlan = plan;
        this._chatView.show(`Plan created: "${taskDescription}" with ${plan.steps.length} step(s)`);
        // H1: Show the generated steps overview in chat panel.
        try {
            this._chatView.showPlanOverview(plan);
        }
        catch (_err) { /* panel disposed — ignore */ }
        // Step C — loop: execute next pending step until done, stopped, or failed.
        while (this._running && plan.status === 'executing') {
            const result = await this.executeNextStep(plan);
            if (result.status === 'failed') {
                plan.status = 'failed';
                break;
            }
            // Check stop signal between steps so user can cancel mid-plan.
            if (!this._running)
                break;
        }
        // Mark as completed if we ran to the end without being stopped.
        plan.status = this._running ? 'completed' : plan.status;
    }
    stop() { this._running = false; }
    dispose() { this.stop(); }
    /** Build checkpoint data after completing a step. */
    buildCheckpoint(plan, stepIndex, artifact, currentStepDescription) {
        const history = [];
        if (artifact) {
            history.push({ index: stepIndex, artifactPath: artifact });
        }
        return { planId: plan.id, stepIndex, history, activeContext: currentStepDescription ? {
                currentStepDescription,
                recentArtifactsHash: this.hashHistory(history),
            } : undefined };
    }
    hashHistory(history) {
        const input = JSON.stringify(history.map((h) => h.artifactPath).filter(Boolean));
        let hash = 0;
        for (let i = 0; i < input.length; i++) {
            hash = ((hash << 5) - hash + input.charCodeAt(i)) | 0;
        }
        return `h_${Math.abs(hash).toString(36)}`;
    }
    /** Call the LLM once and parse response, with configurable timeout. */
    async callLLM(context, model) {
        const client = this._mockLLMClient ?? this._createLLMClient({
            provider: 'ollama', baseUrl: this._config?.modelProvider?.baseUrl ?? 'http://localhost:11434', model,
        });
        let currentContext = context;
        for (let attempt = 0; attempt < 3; attempt += 1) {
            this._ttsrManager?.resetBuffer();
            const result = await this.runStreamAttempt(client, currentContext);
            if (result.matchedRules.length === 0)
                return (0, ResponseParser_1.parseAgentResponse)(result.responseText);
            this._ttsrManager.markInjected(result.matchedRules);
            const injection = this._ttsrManager.buildInjectionText(result.matchedRules);
            currentContext = appendSystemMessage(currentContext, injection);
        }
        throw new Error('Stream abort rules exceeded the retry limit');
    }
    async runStreamAttempt(client, context) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 60_000);
        timeout.unref();
        let responseText = '';
        let matchedRules = [];
        try {
            for await (const chunk of client.generateStream(context, controller.signal)) {
                if (controller.signal.aborted)
                    throw new Error('LLM call timed out');
                matchedRules = this._ttsrManager?.checkDelta(chunk, 'text') ?? [];
                if (matchedRules.length > 0) {
                    controller.abort();
                    break;
                }
                responseText += chunk;
            }
        }
        catch (err) {
            if (matchedRules.length === 0 && isAbortError(err, controller))
                throw new Error('LLM call timed out');
            if (matchedRules.length === 0)
                throw err;
        }
        finally {
            clearTimeout(timeout);
        }
        return { responseText, matchedRules };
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
        // Use mock client if injected (for tests).
        let client = this._mockLLMClient ?? null;
        try {
            if (!client) {
                client = this._createLLMClient({ provider: 'ollama', baseUrl: this._config?.modelProvider?.baseUrl ?? 'http://localhost:11434', model: 'planner-heavy' });
            }
        }
        catch (_err) { /* LLM unavailable — fallback below */ }
        if (client) {
            let responseText = '';
            // I1: AbortController timeout for generateSteps too.
            const controller = new AbortController();
            setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 60_000).unref();
            try {
                for await (const chunk of client.generateStream({ messages: [{ role: 'user', content: prompt }] })) {
                    if (controller.signal.aborted)
                        break;
                    responseText += chunk;
                }
            }
            catch (_abortErr) { /* timeout during step generation — fall through to fallback */ }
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
    /** Regenerate remaining plan steps when the current step fails (Task 5: §10 Future). */
    async regenerateSteps() {
        const plan = this.currentPlan;
        if (!plan)
            return null;
        // Notify chat view of regeneration start.
        try {
            this._chatView.show('Regenerating plan...');
        }
        catch (_err) { }
        // Build context: completed steps + failure info.
        const completedSteps = plan.steps
            .filter(s => s.status === 'done')
            .map(s => `[Step ${s.index}] Done — ${s.resultSummary || '(completed)'}`);
        const prompt = (`You are a planning agent. The user wants to accomplish:\n\n"${plan.taskDescription}"\n\n` +
            `Completed steps so far:\n${completedSteps.join('\n')}\n\n` +
            'Generate new remaining steps as JSON array. Each step must have "type", "description", and "index" fields.\n' +
            'Respond with only a JSON array of steps.');
        // Call planner model with failure context.
        let client = this._mockLLMClient ?? null;
        try {
            if (!client) {
                client = this._createLLMClient({ provider: 'ollama', baseUrl: this._config?.modelProvider?.baseUrl ?? '', model: 'planner-heavy' });
            }
        }
        catch (_err) { }
        if (client) {
            let responseText = '';
            const controller = new AbortController();
            setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 60_000).unref();
            try {
                for await (const chunk of client.generateStream({ messages: [{ role: 'user', content: prompt }] })) {
                    if (controller.signal.aborted)
                        break;
                    responseText += chunk;
                }
            }
            catch (_abortErr) { }
            const parsed = (0, ResponseParser_1.parseAgentResponse)(responseText);
            if (parsed && Array.isArray(parsed.steps)) {
                // Replace old steps with regenerated ones, preserving the currentStepIndex.
                plan.steps = parsed.steps;
                return plan;
            }
        }
        // Regeneration failed — mark remaining (non-done) steps as failed and set status to 'failed'.
        for (const s of plan.steps) {
            if (s.status !== 'done')
                s.status = 'failed';
        }
        plan.status = 'failed';
        return null;
    }
    /** Build the prompt used when asking the LLM to generate plan steps. */
    buildPlanningPrompt(taskDescription) {
        return (`You are a planning agent. The user wants to accomplish:\n\n"${taskDescription}"\n\n` +
            'Generate 3-5 concrete steps as JSON. Each step must have "type", "description", and "index" fields.\n' +
            'Types: plan, code-gen, test-run, review, refactor.\n' +
            'Respond with only a JSON array of steps.');
    }
    /** Public API for UI to regenerate the current plan mid-execution (Task 12). */
    async regenerateCurrentPlan() {
        const plan = this.currentPlan;
        if (!plan || plan.status !== 'executing')
            return null;
        // Call LLM with completed steps + failure context.
        const regenerated = await this.regenerateSteps();
        if (regenerated) {
            try {
                this._chatView.show('Plan regenerated successfully.');
            }
            catch { }
            try {
                this._chatView.showPlanOverview(regenerated);
            }
            catch { }
        }
        else {
            try {
                this._chatView.show('Regeneration failed — plan marked as failed.');
            }
            catch { }
        }
        return regenerated;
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
            // Step 2 — Build context (plan summary + recent artifacts) and use it.
            const ctx = (0, ContextBuilder_1.buildContext)(plan, nextStep.index);
            // Step 3 — Call LLM client with built context (with retry on parse failure).
            let responseText = '';
            this._ttsrManager?.startTurn();
            let parsed = await this.tryWithRetry(ctx, selectedModel.model);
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
            // Step 5b — Write artifacts to disk (I3).
            if (parsed && parsed.artifact && artifactPath && this._stateManager) {
                try {
                    await (0, StateManager_1.writeArtifact)(this._stateManager.getDir(), plan.id, nextStep.index, JSON.stringify(parsed));
                }
                catch (_err) { /* best-effort */ }
            }
            // Step 6 — Persist state via injected StateManager (if present). I2: sync with retry.
            if (this._stateManager) {
                this._stateManager.savePlan('out', plan);
                try {
                    const cp = this.buildCheckpoint(plan, nextStep.index, artifactPath, nextStep.description);
                    // Include a snapshot of the current step in checkpoint for recovery.
                    cp.stateSnapshot = JSON.stringify({
                        status: plan.status,
                        currentStepIndex: plan.currentStepIndex,
                    });
                    this._stateManager.saveCheckpoint('out', cp);
                }
                catch (_err) { /* don't fail the whole step */ }
            }
            const artifactMsg = parsed.artifact ? `Artifact: ${parsed.artifact}` : '';
            // Notify chat view with step result and updated plan overview (H2).
            this._chatView.show(`${artifactMsg} Done.`, artifactPath);
            try {
                this._chatView.showPlanOverview(plan);
            }
            catch (_err) { /* panel disposed — ignore */ }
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