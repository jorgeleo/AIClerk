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
// Session 3 — Task 2.3: Integration test for State round-trip
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const test_runner_1 = require("./test-runner");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'state-integration-'));
function cleanup() {
    try {
        fs.rmSync(tmpDir, { recursive: true });
    }
    catch { }
}
(0, test_runner_1.run)('StateManager round-trips a plan and checkpoint end-to-end', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const sm = require('../src/state-manager/StateManager');
    // Create a plan.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const planMod = require('../src/state-manager/PlanModel');
    const plan = planMod.createPlan('integration-plan', 'Test task');
    plan.steps.push({ index: 0, type: 'plan', description: 'step one', status: 'done' });
    // Save both to disk. (I2: sync with fire-and-forget retry.)
    sm.savePlan(tmpDir, plan);
    sm.saveCheckpoint(tmpDir, { planId: 'integration-plan', stepIndex: 1 });
    // Load them back.
    const loadedPlan = sm.loadPlan(tmpDir);
    const loadedCp = sm.loadCheckpoint(tmpDir);
    if (!loadedPlan)
        throw new Error('plan was not loaded');
    if (loadedPlan.id !== 'integration-plan')
        throw new Error('id mismatch after load');
    if (loadedCp.stepIndex !== 1) {
        throw new Error(`expected stepIndex=1, got ${JSON.stringify(loadedCp)}`);
    }
    // Verify files exist on disk.
    const planFile = path.join(tmpDir, 'agent-plan.json');
    if (!fs.existsSync(planFile))
        throw new Error('plan file missing from disk');
    const cpFile = path.join(tmpDir, 'agent-checkpoint.json');
    if (!fs.existsSync(cpFile))
        throw new Error('checkpoint file missing from disk');
});
cleanup();
//# sourceMappingURL=state-integration.test.js.map