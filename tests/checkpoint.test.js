"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Session 2 — Task 1.3: Tests for Checkpoint Model (written before implementation)
const test_runner_1 = require("./test-runner");
const CheckpointModel_1 = require("../src/state-manager/CheckpointModel");
(0, test_runner_1.run)('createCheckpoint creates a checkpoint with required fields', () => {
    const cp = (0, CheckpointModel_1.createCheckpoint)('plan-123', 4);
    if (!cp.planId)
        throw new Error('planId must be set');
    if (cp.stepIndex !== 4)
        throw new Error(`expected stepIndex=4, got ${cp.stepIndex}`);
});
(0, test_runner_1.run)('checkpoint toJSON() returns serializable object', () => {
    const cp = (0, CheckpointModel_1.createCheckpoint)('plan-123', 4);
    const json = JSON.stringify(cp.toJSON());
    if (!json.includes('plan-123'))
        throw new Error('JSON missing planId');
});
(0, test_runner_1.run)('checkpoint fromJSON() reconstructs the original checkpoint', () => {
    const original = (0, CheckpointModel_1.createCheckpoint)('plan-abc', 7);
    const json = JSON.stringify(original.toJSON());
    const restored = CheckpointModel_1.Checkpoint.fromJSON(json);
    if (restored.planId !== 'plan-abc')
        throw new Error('planId mismatch');
    if (restored.stepIndex !== 7)
        throw new Error('stepIndex mismatch');
});
(0, test_runner_1.run)('checkpoint history array is empty on creation', () => {
    const cp = (0, CheckpointModel_1.createCheckpoint)('p1', 0);
    if (!Array.isArray(cp.history))
        throw new Error('history must be an array');
    if (cp.history.length !== 0)
        throw new Error(`expected empty history, got ${cp.history.length}`);
});
//# sourceMappingURL=checkpoint.test.js.map