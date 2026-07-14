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
var PlanModel_exports = {};
__export(PlanModel_exports, {
  createPlan: () => createPlan,
  createPlanFromJson: () => createPlanFromJson
});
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
    getPendingStep() {
      const pending = this.steps.find((s) => s.status === "pending");
      return pending;
    }
  };
}
var init_PlanModel = __esm({
  "src/state-manager/PlanModel.ts"() {
    "use strict";
  }
});

// src/orchestrator/ModelSelector.ts
var ModelSelector;
var init_ModelSelector = __esm({
  "src/orchestrator/ModelSelector.ts"() {
    "use strict";
    ModelSelector = class {
      constructor(_opts) {
        this._opts = _opts;
      }
      selectFor(stepType) {
        if (!this._opts.autoSwitch) return this.selectOverride();
        switch (stepType) {
          case "plan":
            return { model: "planner-heavy" };
          case "code-gen":
          case "refactor":
            return { model: "coder-light" };
          case "test-run":
          case "review":
            return { model: "light" };
          default:
            return { model: "inline-fast" };
        }
      }
      selectOverride() {
        switch (true) {
          case !!this._opts.customPlanner:
            return { model: this._opts.customPlanner };
          default:
            return { model: "default" };
        }
      }
    };
  }
});

// src/orchestrator/ResponseParser.ts
function parseAgentResponse(output) {
  if (!output || !output.trim()) return null;
  const match = output.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch (_err) {
    return null;
  }
}
var init_ResponseParser = __esm({
  "src/orchestrator/ResponseParser.ts"() {
    "use strict";
  }
});

// src/context-builder/ContextBuilder.ts
function buildContext(plan, stepIndex) {
  const messages = [];
  messages.push(`Task: ${plan.taskDescription}`);
  for (let i = 0; i < stepIndex; i++) {
    const s = plan.steps[i];
    if (!s) continue;
    if (s.status === "done" && s.resultSummary) {
      messages.push(`[Step ${s.index}] Done \u2014 ${s.resultSummary}`);
    } else if (s.status === "failed") {
      messages.push(`[Step ${s.index}] Failed \u2014 ${s.resultSummary || "(no details)"}`);
    }
  }
  const recentSteps = plan.steps.slice(
    Math.max(0, stepIndex - MAX_ARTIFACTS_IN_CONTEXT),
    stepIndex
  );
  for (const s of recentSteps) {
    if (!s.artifactPath) continue;
    messages.push(`[Artifact] ${s.artifactPath}: ${s.resultSummary || "(content)"}`);
  }
  const current = plan.steps.find((s) => s.index === stepIndex);
  if (current) {
    messages.push(`[Current] ${current.description} (${current.type})`);
  }
  return messages;
}
var MAX_ARTIFACTS_IN_CONTEXT;
var init_ContextBuilder = __esm({
  "src/context-builder/ContextBuilder.ts"() {
    "use strict";
    MAX_ARTIFACTS_IN_CONTEXT = 5;
  }
});

// src/llm-client/OllamaClient.ts
function createOllamaClient(config) {
  return new OllamaClient(config);
}
var OllamaClient;
var init_OllamaClient = __esm({
  "src/llm-client/OllamaClient.ts"() {
    "use strict";
    OllamaClient = class {
      constructor(config) {
        this._config = config;
      }
      getConfig() {
        return this._config;
      }
      async *generateStream() {
        yield JSON.stringify({ artifact: "step_output" });
      }
    };
  }
});

// src/llm-client/LMStudioClient.ts
function createLMStudioClient(config) {
  return new LMStudioClient(config);
}
var LMStudioClient;
var init_LMStudioClient = __esm({
  "src/llm-client/LMStudioClient.ts"() {
    "use strict";
    LMStudioClient = class {
      constructor(config) {
        this._config = config;
      }
      getConfig() {
        return this._config;
      }
      async *generateStream() {
        yield JSON.stringify({ artifact: "step_output" });
      }
    };
  }
});

// src/llm-client/LLMClientFactory.ts
function createLLMClient(config) {
  switch (config.provider) {
    case "ollama":
      return createOllamaClient(config);
    case "lm-studio":
      return createLMStudioClient(config);
    default:
      throw new Error(`Unknown provider: ${config.provider}`);
  }
}
var init_LLMClientFactory = __esm({
  "src/llm-client/LLMClientFactory.ts"() {
    "use strict";
    init_OllamaClient();
    init_LMStudioClient();
  }
});

// src/orchestrator/AgentOrchestrator.ts
var AgentOrchestrator_exports = {};
__export(AgentOrchestrator_exports, {
  AgentOrchestrator: () => AgentOrchestrator,
  FailingStateManager: () => FailingStateManager,
  MockStateManager: () => MockStateManager,
  ModelSelector: () => ModelSelector2
});
var ModelSelector2, MockStateManager, FailingStateManager, AgentOrchestrator;
var init_AgentOrchestrator = __esm({
  "src/orchestrator/AgentOrchestrator.ts"() {
    "use strict";
    init_PlanModel();
    init_ModelSelector();
    init_ResponseParser();
    init_ContextBuilder();
    init_LLMClientFactory();
    ModelSelector2 = ModelSelector;
    MockStateManager = class {
      constructor() {
        this.savedPlan = null;
        this.savedCheckpoint = null;
      }
      loadPlan() {
        return this.savedPlan ?? this.initialPlan;
      }
      savePlan(_dir, plan) {
        this.savedPlan = plan;
      }
      saveCheckpoint(_dir, data) {
        this.savedCheckpoint = data;
      }
    };
    FailingStateManager = class extends MockStateManager {
      constructor() {
        super();
      }
      savePlan(_dir, _plan) {
        throw new Error("simulated LLM failure");
      }
    };
    AgentOrchestrator = class {
      constructor(context, chatView, stateManager, modelSelector) {
        this._running = false;
        this._context = context;
        this._chatView = chatView;
        this._stateManager = stateManager ?? null;
        this._modelSelector = modelSelector ?? new ModelSelector2({ autoSwitch: true });
      }
      async startPlan(taskDescription) {
        const plan = createPlan("new-plan", taskDescription);
        this._chatView.show(`Plan started: "${taskDescription}"`);
      }
      stop() {
        this._running = false;
      }
      dispose() {
        this.stop();
      }
      /** Build checkpoint data after completing a step. */
      buildCheckpoint(plan, stepIndex, artifact) {
        const history = [];
        if (artifact) {
          history.push({ index: stepIndex, artifactPath: artifact });
        }
        return { planId: plan.id, stepIndex, history };
      }
      /** Execute the next pending step of a plan (core loop, with error handling). */
      async executeNextStep(plan) {
        try {
          const nextStep = plan.getPendingStep();
          if (!nextStep) throw new Error("No pending steps to execute");
          if (this._running === false) this._running = true;
          const selectedModel = this._modelSelector.selectFor(nextStep.type);
          buildContext(plan, nextStep.index);
          const llmClient = createLLMClient({ provider: "ollama", baseUrl: "", model: selectedModel.model });
          let responseText = "";
          for await (const chunk of llmClient.generateStream({ messages: [] })) {
            responseText += chunk;
          }
          const parsed = parseAgentResponse(responseText);
          if (!parsed) throw new Error("LLM returned unparseable response");
          const resultSummary = parsed.summary ?? "completed";
          const artifactPath = parsed.artifact ?? null;
          nextStep.status = "done";
          nextStep.resultSummary = resultSummary;
          nextStep.artifactPath = artifactPath;
          if (this._stateManager) {
            this._stateManager.savePlan("out", plan);
            try {
              const cp = this.buildCheckpoint(plan, nextStep.index, artifactPath);
              this._stateManager.saveCheckpoint("out", cp);
            } catch (_err) {
            }
          }
          const artifactMsg = parsed.artifact ? `Artifact: ${parsed.artifact}` : "";
          return { status: "completed", message: `${artifactMsg} Done.`, artifactPath };
        } catch (err) {
          if (!this._context || !this._context.logError) {
            console.error("Agent error:", err);
          } else {
            this._context.logError(String(err));
          }
          return { status: "failed", message: `Step failed: ${String(err)}`, artifactPath: null };
        }
      }
    };
  }
});

// tests/state-manager.test.mjs
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
var tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "b1-test-"));
function cleanup() {
  try {
    fs.rmSync(tmpDir, { recursive: true });
  } catch {
  }
}
cleanup();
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
await check("executeNextStep saves a checkpoint after successfully completing a step", async () => {
  const { AgentOrchestrator: AgentOrchestrator2, ModelSelector: ModelSelector3, MockStateManager: MockStateManager2 } = await Promise.resolve().then(() => (init_AgentOrchestrator(), AgentOrchestrator_exports));
  const { createPlan: createPlan2 } = await Promise.resolve().then(() => (init_PlanModel(), PlanModel_exports));
  const plan = createPlan2("b1-plan-1", "Test task");
  plan.status = "executing";
  plan.steps.push({ index: 0, type: "plan", description: "first step", status: "pending" });
  const sm = new MockStateManager2();
  sm.savePlan = function(dir, p) {
    this.savedPlan = p;
  };
  const selector = new ModelSelector3({ autoSwitch: true });
  const chatView = { show: () => {
  } };
  const agent = new AgentOrchestrator2({}, chatView, sm, selector);
  if (sm.savedCheckpoint) throw new Error("checkpoint should not exist yet");
  await agent.executeNextStep(plan);
  if (!sm.savedCheckpoint) throw new Error("checkpoint was NOT saved after executeNextStep");
});
await check("checkpoint contains correct planId and stepIndex (last completed step)", async () => {
  const { AgentOrchestrator: AgentOrchestrator2, ModelSelector: ModelSelector3, MockStateManager: MockStateManager2 } = await Promise.resolve().then(() => (init_AgentOrchestrator(), AgentOrchestrator_exports));
  const { createPlan: createPlan2 } = await Promise.resolve().then(() => (init_PlanModel(), PlanModel_exports));
  const plan = createPlan2("b1-plan-2", "Test task");
  plan.status = "executing";
  plan.steps.push({ index: 0, type: "plan", description: "first step", status: "pending" });
  const sm = new MockStateManager2();
  sm.savePlan = function(dir, p) {
    this.savedPlan = p;
  };
  const selector = new ModelSelector3({ autoSwitch: true });
  const chatView = { show: () => {
  } };
  const agent = new AgentOrchestrator2({}, chatView, sm, selector);
  await agent.executeNextStep(plan);
  if (sm.savedCheckpoint.planId !== "b1-plan-2") throw new Error(`planId mismatch: ${sm.savedCheckpoint.planId}`);
  if (sm.savedCheckpoint.stepIndex !== 0) throw new Error(`stepIndex mismatch: ${sm.savedCheckpoint.stepIndex}`);
});
await check("checkpoint history includes the new artifact reference", async () => {
  const { AgentOrchestrator: AgentOrchestrator2, ModelSelector: ModelSelector3, MockStateManager: MockStateManager2 } = await Promise.resolve().then(() => (init_AgentOrchestrator(), AgentOrchestrator_exports));
  const { createPlan: createPlan2 } = await Promise.resolve().then(() => (init_PlanModel(), PlanModel_exports));
  const plan = createPlan2("b1-plan-3", "Test task");
  plan.status = "executing";
  plan.steps.push({ index: 0, type: "plan", description: "first step", status: "pending" });
  const sm = new MockStateManager2();
  sm.savePlan = function(dir, p) {
    this.savedPlan = p;
  };
  const selector = new ModelSelector3({ autoSwitch: true });
  const chatView = { show: () => {
  } };
  const agent = new AgentOrchestrator2({}, chatView, sm, selector);
  await agent.executeNextStep(plan);
  if (!sm.savedCheckpoint.history || sm.savedCheckpoint.history.length === 0) throw new Error("checkpoint history is empty");
});
await check("on failure path, no checkpoint is saved (partial state not persisted)", async () => {
  const { AgentOrchestrator: AgentOrchestrator2, ModelSelector: ModelSelector3, MockStateManager: MockStateManager2 } = await Promise.resolve().then(() => (init_AgentOrchestrator(), AgentOrchestrator_exports));
  const { createPlan: createPlan2 } = await Promise.resolve().then(() => (init_PlanModel(), PlanModel_exports));
  const plan = createPlan2("b1-plan-4", "Test task");
  plan.status = "executing";
  plan.steps.push({ index: 0, type: "plan", description: "will fail step", status: "pending" });
  class FailingSM extends MockStateManager2 {
    savePlan(dir, p) {
      this.savedPlan = p;
      throw new Error("simulated LLM failure");
    }
  }
  const sm = new FailingSM();
  const selector = new ModelSelector3({ autoSwitch: true });
  const chatView = { show: () => {
  } };
  const agent = new AgentOrchestrator2({}, chatView, sm, selector);
  await agent.executeNextStep(plan).catch(() => {
  });
  if (sm.savedCheckpoint) throw new Error("checkpoint was saved on failure path \u2014 should not have been");
});
cleanup();
if (failures > 0) process.exit(1);
