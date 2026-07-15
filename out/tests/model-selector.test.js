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
// Session 6 — Tests for Orchestrator State Machine (written before implementation)
const test_runner_1 = require("./test-runner");
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const os = __importStar(require("node:os"));
function mktmp(prefix = 'aiclerk-test-') {
    return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}
function cleanup(dir) {
    try {
        fs.rmSync(dir, { recursive: true });
    }
    catch (_e) { } // eslint-disable-line @typescript-eslint/no-unused-vars
}
// --- ModelSelector tests (updated for Task 8 + Task 7 schema fields) ---
(0, test_runner_1.run)('selectFor planner-heavy steps returns a heavy model config', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ModelSelector } = require('../src/orchestrator/ModelSelector');
    const sel = new ModelSelector({ autoSwitch: true });
    const result = sel.selectFor('plan');
    if (result.model !== 'planner-heavy')
        throw new Error(`expected planner-heavy, got ${result.model}`);
});
(0, test_runner_1.run)('selectFor code-gen steps returns a coder model config', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ModelSelector } = require('../src/orchestrator/ModelSelector');
    const sel = new ModelSelector({ autoSwitch: true });
    if (sel.selectFor('code-gen').model !== 'coder-light')
        throw new Error();
    if (sel.selectFor('refactor').model !== 'coder-light')
        throw new Error();
});
(0, test_runner_1.run)('selectFor inline steps returns the fastest model config', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ModelSelector } = require('../src/orchestrator/ModelSelector');
    const sel = new ModelSelector({ autoSwitch: true });
    if (sel.selectFor('inline').model !== 'inline-fast')
        throw new Error();
});
(0, test_runner_1.run)('selectFor review/test-run uses a light model config', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ModelSelector } = require('../src/orchestrator/ModelSelector');
    const sel = new ModelSelector({ autoSwitch: true });
    if (sel.selectFor('review').model !== 'light')
        throw new Error();
    if (sel.selectFor('test-run').model !== 'light')
        throw new Error();
});
(0, test_runner_1.run)('selectFor respects user override when autoSwitch is disabled', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ModelSelector } = require('../src/orchestrator/ModelSelector');
    const sel = new ModelSelector({ autoSwitch: false, customPlanner: 'my-custom-model' });
    if (sel.selectFor('plan').model !== 'my-custom-model')
        throw new Error();
});
(0, test_runner_1.run)('selectFor respects inline override when set', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ModelSelector } = require('../src/orchestrator/ModelSelector');
    const sel = new ModelSelector({ autoSwitch: true, customInline: 'fast-inline' });
    if (sel.selectFor('inline').model !== 'fast-inline')
        throw new Error();
});
(0, test_runner_1.run)('selectFor respects coder override when set', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ModelSelector } = require('../src/orchestrator/ModelSelector');
    const sel = new ModelSelector({ autoSwitch: true, customCoder: 'my-coder' });
    if (sel.selectFor('code-gen').model !== 'my-coder')
        throw new Error();
});
// --- SidebarView tests (Task 13) ---
(0, test_runner_1.run)('SidebarView constructor accepts orchestrator', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
    const { createSidebarView } = require('../src/ui/SidebarView');
    const mockContext = { subscriptions: [] };
    // This just verifies the function doesn't throw on construction.
    try {
        createSidebarView(mockContext);
    }
    catch (err) {
        if (!(err instanceof Error))
            throw err;
        // VS Code APIs are unavailable outside VS Code — that's fine, we're testing
        // that the constructor accepts parameters without throwing early errors.
        if (!err.message.includes('vscode.window') && !err.message.includes('Webview')) {
            throw new Error(`unexpected error: ${err.message}`);
        }
    }
});
//# sourceMappingURL=model-selector.test.js.map