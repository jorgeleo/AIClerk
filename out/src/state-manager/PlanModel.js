"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPlan = createPlan;
exports.createPlanFromJson = createPlanFromJson;
/** Create a new plan with defaults. */
function createPlan(id, description) {
    return makePlan(id, 'planning', description);
}
/** Restore a plan from its JSON serialization (round-trip). */
function createPlanFromJson(json) {
    const data = JSON.parse(json);
    return makePlan(data.id, data.status, data.taskDescription, data.currentStepIndex ?? -1, data.steps);
}
/** Internal constructor shared by factory and deserialization. */
function makePlan(id, status, taskDescription, currentStepIndex = -1, steps = []) {
    return {
        id,
        createdAt: new Date().toISOString(),
        status,
        taskDescription,
        currentStepIndex,
        steps,
        getPendingStep() {
            const pending = this.steps.find((s) => s.status === 'pending');
            return pending;
        },
    };
}
//# sourceMappingURL=PlanModel.js.map