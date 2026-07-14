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
    }
    loadPlan() { return this.savedPlan ?? this.initialPlan; }
    savePlan(_dir, plan) { this.savedPlan = plan; }
    saveCheckpoint(_dir, _data) { }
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
        this._context = context;
        this._chatView = chatView;
        this._stateManager = stateManager ?? null;
        this._modelSelector = modelSelector ?? new exports.ModelSelector({ autoSwitch: true });
    }
    async startPlan(taskDescription) {
        const plan = (0, PlanModel_1.createPlan)('new-plan', taskDescription);
        this._chatView.show(`Plan started: "${taskDescription}"`);
    }
    stop() { this._running = false; }
    dispose() { this.stop(); }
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
            // Step 3 — Call LLM client.
            const llmClient = (0, LLMClientFactory_1.createLLMClient)({ provider: 'ollama', baseUrl: '', model: selectedModel.model });
            let responseText = '';
            for await (const chunk of llmClient.generateStream({ messages: [] })) {
                responseText += chunk;
            }
            // Step 4 — Parse structured output from the LLM.
            const parsed = (0, ResponseParser_1.parseAgentResponse)(responseText);
            if (!parsed)
                throw new Error('LLM returned unparseable response');
            // Step 5 — Update step status and artifact reference.
            nextStep.status = 'done';
            nextStep.resultSummary = parsed.summary ?? 'completed';
            nextStep.artifactPath = parsed.artifact ?? null;
            // Step 6 — Persist state via injected StateManager (if present).
            if (this._stateManager) {
                this._stateManager.savePlan('out', plan);
            }
            const artifactMsg = parsed.artifact ? `Artifact: ${parsed.artifact}` : '';
            return { status: 'completed', message: `${artifactMsg} Done.`, artifactPath: nextStep.artifactPath };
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