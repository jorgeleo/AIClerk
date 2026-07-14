var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/state-manager/PlanModel.ts
function createPlan(id, description) {
  return makePlan(id, "planning", description);
}
function createPlanFromJson(json) {
  const data = JSON.parse(json);
  return makePlan(
    data.id,
    data.status,
    data.taskDescription,
    data.currentStepIndex ?? -1,
    data.steps
  );
}
function makePlan(id, status, taskDescription, currentStepIndex = -1, steps = []) {
  return {
    id,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    status,
    taskDescription,
    currentStepIndex,
    steps,
    /** Return first pending step *after* currentStepIndex (J3). */
    getPendingStep() {
      const idx = this.currentStepIndex;
      return this.steps.find((s) => s.status === "pending" && s.index > idx);
    },
    toJSON() {
      return {
        id: this.id,
        createdAt: this.createdAt,
        status: this.status,
        taskDescription: this.taskDescription,
        currentStepIndex: this.currentStepIndex,
        steps: this.steps
      };
    }
  };
}
var init_PlanModel = __esm({
  "src/state-manager/PlanModel.ts"() {
    "use strict";
  }
});

// src/state-manager/PlanValidator.ts
var PlanValidator_exports = {};
__export(PlanValidator_exports, {
  createPlan: () => createPlan,
  createPlanFromJson: () => createPlanFromJson,
  isStepStatusValid: () => isStepStatusValid,
  isStepTypeValid: () => isStepTypeValid,
  isValidPlan: () => isValidPlan
});
function isStepTypeValid(type) {
  return typeof type === "string" && VALID_STEP_TYPES.has(type);
}
function isStepStatusValid(status) {
  return typeof status === "string" && VALID_STEP_STATUSES.has(status);
}
function isValidPlan(plan) {
  if (!plan.id || typeof plan.id !== "string") return false;
  const steps = plan.steps;
  if (steps && !Array.isArray(steps)) return false;
  for (const step of steps ?? []) {
    if (!isStepTypeValid(step.type)) return false;
    if (!isStepStatusValid(step.status)) return false;
  }
  return true;
}
var VALID_STEP_TYPES, VALID_STEP_STATUSES;
var init_PlanValidator = __esm({
  "src/state-manager/PlanValidator.ts"() {
    "use strict";
    init_PlanModel();
    VALID_STEP_TYPES = /* @__PURE__ */ new Set(["plan", "code-gen", "test-run", "review", "refactor"]);
    VALID_STEP_STATUSES = /* @__PURE__ */ new Set(["pending", "in-progress", "done", "failed"]);
  }
});

// tests/plan-validator.test.mjs
import assert from "node:assert";
var failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  \u2717 ${name} \u2014 ${msg}`);
    failures++;
    throw err;
  }
}
await check("isValidPlan returns true for a well-formed plan", async () => {
  const { isValidPlan: isValidPlan2, isStepStatusValid: isStepStatusValid2, isStepTypeValid: isStepTypeValid2 } = await Promise.resolve().then(() => (init_PlanValidator(), PlanValidator_exports));
  const plan = { id: "test-1", createdAt: (/* @__PURE__ */ new Date()).toISOString(), status: "planning", taskDescription: "test" };
  assert.ok(isValidPlan2(plan), "should be valid with required fields");
});
await check("isValid rejects plans with missing required fields (id)", async () => {
  const { isValidPlan: isValidPlan2 } = await Promise.resolve().then(() => (init_PlanValidator(), PlanValidator_exports));
  const plan = { createdAt: (/* @__PURE__ */ new Date()).toISOString(), taskDescription: "test" };
  assert.ok(!isValidPlan2(plan), "should reject missing id");
});
await check("isStepTypeValid accepts all 5 step types from spec", async () => {
  const { isStepTypeValid: isStepTypeValid2 } = await Promise.resolve().then(() => (init_PlanValidator(), PlanValidator_exports));
  for (const type of ["plan", "code-gen", "test-run", "review", "refactor"]) {
    assert.ok(isStepTypeValid2(type), `type ${type} should be valid`);
  }
  assert.ok(!isStepTypeValid2("invalid-type"), "should reject unknown type");
});
await check("isStepStatusValid accepts all 4 step statuses from spec", async () => {
  const { isStepStatusValid: isStepStatusValid2 } = await Promise.resolve().then(() => (init_PlanValidator(), PlanValidator_exports));
  for (const status of ["pending", "in-progress", "done", "failed"]) {
    assert.ok(isStepStatusValid2(status), `status ${status} should be valid`);
  }
  assert.ok(!isStepStatusValid2("unknown"), "should reject unknown status");
});
if (failures > 0) process.exit(1);
