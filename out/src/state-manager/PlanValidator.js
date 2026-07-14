"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPlanFromJson = exports.createPlan = void 0;
exports.isStepTypeValid = isStepTypeValid;
exports.isStepStatusValid = isStepStatusValid;
exports.isValidPlan = isValidPlan;
var PlanModel_js_1 = require("./PlanModel.js");
Object.defineProperty(exports, "createPlan", { enumerable: true, get: function () { return PlanModel_js_1.createPlan; } });
Object.defineProperty(exports, "createPlanFromJson", { enumerable: true, get: function () { return PlanModel_js_1.createPlanFromJson; } });
/** All valid step types per the design spec. */
const VALID_STEP_TYPES = new Set(['plan', 'code-gen', 'test-run', 'review', 'refactor']);
/** All valid step statuses per the design spec. */
const VALID_STEP_STATUSES = new Set(['pending', 'in-progress', 'done', 'failed']);
/** Check whether a type string is one of the allowed values. */
function isStepTypeValid(type) {
    return typeof type === 'string' && VALID_STEP_TYPES.has(type);
}
/** Check whether a status string is one of the allowed values. */
function isStepStatusValid(status) {
    return typeof status === 'string' && VALID_STEP_STATUSES.has(status);
}
/** Validate that a plan object has all required fields with correct types. */
function isValidPlan(plan) {
    // Required top-level fields
    if (!plan.id || typeof plan.id !== 'string')
        return false;
    const steps = plan.steps;
    if (steps && !Array.isArray(steps))
        return false;
    // Validate each step (if any)
    for (const step of steps ?? []) {
        if (!isStepTypeValid(step.type))
            return false;
        if (!isStepStatusValid(step.status))
            return false;
    }
    return true;
}
//# sourceMappingURL=PlanValidator.js.map