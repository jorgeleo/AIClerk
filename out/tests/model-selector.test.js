"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Session 5/6 — Tests for ModelSelector (written before implementation)
const test_runner_1 = require("./test-runner");
(0, test_runner_1.run)('selectFor planner-heavy steps returns a heavy model config', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ms = require('../src/orchestrator/ModelSelector');
    const selector = new ms.ModelSelector({ autoSwitch: true });
    const result = selector.selectFor('plan');
    if (result.model !== 'planner-heavy')
        throw new Error(`expected planner-heavy, got ${result.model}`);
});
(0, test_runner_1.run)('selectFor code-gen steps returns a coder model config', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ms = require('../src/orchestrator/ModelSelector');
    const selector = new ms.ModelSelector({ autoSwitch: true });
    const result = selector.selectFor('code-gen');
    if (result.model !== 'coder-light')
        throw new Error(`expected coder-light, got ${result.model}`);
});
(0, test_runner_1.run)('selectFor inline steps returns the fastest model config', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ms = require('../src/orchestrator/ModelSelector');
    const selector = new ms.ModelSelector({ autoSwitch: true });
    const result = selector.selectFor('inline');
    if (result.model !== 'inline-fast')
        throw new Error(`expected inline-fast, got ${result.model}`);
});
(0, test_runner_1.run)('selectFor review/test-run uses a light model config', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ms = require('../src/orchestrator/ModelSelector');
    const selector = new ms.ModelSelector({ autoSwitch: true });
    const result1 = selector.selectFor('review');
    const result2 = selector.selectFor('test-run');
    if (result1.model !== 'light')
        throw new Error(`expected light, got ${result1.model}`);
    if (result2.model !== 'light')
        throw new Error(`expected light for test-run, got ${result2.model}`);
});
(0, test_runner_1.run)('selectFor respects user override when autoSwitch is disabled', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ms = require('../src/orchestrator/ModelSelector');
    const selector = new ms.ModelSelector({ autoSwitch: false, customPlanner: 'my-planner-model' });
    const result = selector.selectFor('plan');
    if (result.model !== 'my-planner-model')
        throw new Error(`expected my-planner-model, got ${result.model}`);
});
//# sourceMappingURL=model-selector.test.js.map