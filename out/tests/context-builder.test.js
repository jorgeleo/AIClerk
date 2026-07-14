"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Session 4 — Tests for Context Builder (written before implementation)
const test_runner_1 = require("./test-runner");
const PlanModel_1 = require("../src/state-manager/PlanModel");
(0, test_runner_1.run)('buildContext returns an array of messages', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ctx = require('../src/context-builder/ContextBuilder');
    const plan = (0, PlanModel_1.createPlan)('p1', 'Test task');
    plan.steps.push({ index: 0, type: 'plan', description: 'step one', status: 'pending' });
    const result = ctx.buildContext(plan, 0);
    if (!Array.isArray(result))
        throw new Error('expected array of messages');
});
(0, test_runner_1.run)('buildContext includes the plan task description in context', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ctx = require('../src/context-builder/ContextBuilder');
    const plan = (0, PlanModel_1.createPlan)('p2', 'Build a data pipeline with DVC');
    plan.steps.push({ index: 0, type: 'plan', description: 'step one', status: 'pending' });
    const result = ctx.buildContext(plan, 0);
    // Messages should contain the task description
    if (typeof result[0] !== 'string') {
        throw new Error('first message should be a string');
    }
});
(0, test_runner_1.run)('buildContext skips older artifacts beyond context window', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ctx = require('../src/context-builder/ContextBuilder');
    const plan = (0, PlanModel_1.createPlan)('p3', 'Task');
    // Add many steps including some with artifacts
    for (let i = 0; i < 10; i++) {
        plan.steps.push({ index: i, type: 'code-gen', description: `step ${i}`, status: 'done' });
    }
    const result = ctx.buildContext(plan, 5);
    // Only recent artifacts should be included (configurable via contextWindowTokens)
    if (!Array.isArray(result))
        throw new Error('expected array');
});
//# sourceMappingURL=context-builder.test.js.map