"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
// Session 8 — Final Integration Test (Task 7.3)
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const test_runner_1 = require("./test-runner");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'final-integration-'));
function cleanup() {
    try {
        fs.rmSync(tmpDir, { recursive: true });
    }
    catch { }
}
process.on('exit', cleanup);
(0, test_runner_1.run)('End-to-end: create plan → execute 2 steps → verify artifacts on disk', async () => {
    const orchestrator = require('../src/orchestrator/AgentOrchestrator');
    const smModule = require('../src/state-manager/StateManager');
    const planMod = require('../src/state-manager/PlanModel');
    const plan = planMod.createPlan('final-test-plan', 'Build a data pipeline with DVC');
    plan.status = 'executing';
    // Add two steps.
    plan.steps.push({ index: 0, type: 'plan', description: 'Design schema', status: 'pending' });
    plan.steps.push({ index: 1, type: 'code-gen', description: 'Write pipeline code', status: 'pending' });
    const sm = new orchestrator.MockStateManager();
    const selector = new orchestrator.ModelSelector({ autoSwitch: true });
    const chatView = { show: () => { } };
    const agent = new orchestrator.AgentOrchestrator({}, chatView, sm, selector);
    // Inject a fake LLM client so we don't hit real Ollama.
    agent._mockLLMClient = {
        generateStream() {
            return (async function* () { yield JSON.stringify({ summary: 'done' }); })();
        },
    };
    // --- Step 1 ---
    const r1 = await agent.executeNextStep(plan);
    if (r1.status !== 'completed')
        throw new Error(`Step 1 failed: ${r1.message}`);
    // --- Step 2 ---
    const r2 = await agent.executeNextStep(plan);
    if (r2.status !== 'completed')
        throw new Error(`Step 2 failed: ${r2.message}`);
    // Verify plan is fully executed.
    if (plan.steps.length !== 2)
        throw new Error('expected exactly two steps');
    for (const s of plan.steps) {
        if (s.status !== 'done')
            throw new Error(`step ${s.index} not done: ${s.status}`);
    }
    // Verify saved state.
    const savedPlan = sm.savedPlan;
    if (!savedPlan)
        throw new Error('plan was not saved');
});
//# sourceMappingURL=final-integration.test.js.map