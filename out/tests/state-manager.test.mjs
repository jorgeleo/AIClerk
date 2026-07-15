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
function buildContext(plan, stepIndex, _options) {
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
  const maxArtifacts = _options?.maxArtifactsInContext ?? MAX_ARTIFACTS_IN_CONTEXT;
  const recentSteps = plan.steps.slice(
    Math.max(0, stepIndex - maxArtifacts),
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
      constructor(context, chatView, stateManager, modelSelector, config) {
        this._running = false;
        this.currentPlan = null;
        this._context = context;
        this._chatView = chatView;
        this._stateManager = stateManager ?? null;
        this._config = config;
        const selector = modelSelector ?? new ModelSelector2({ autoSwitch: true });
        if (config?.modelSelection?.customCoder) {
          selector.customPlanner = config.modelSelection.customCoder;
        }
        this._modelSelector = selector;
      }
      async startPlan(taskDescription) {
        const plan = createPlan("plan-" + Date.now(), taskDescription);
        await this.generateSteps(plan, taskDescription);
        plan.status = "executing";
        this.currentPlan = plan;
        this._chatView.show(`Plan created: "${taskDescription}" with ${plan.steps.length} step(s)`);
        try {
          this._chatView.showPlanOverview(plan);
        } catch (_err) {
        }
      }
      stop() {
        this._running = false;
      }
      dispose() {
        this.stop();
      }
      /** Build checkpoint data after completing a step. */
      buildCheckpoint(plan, stepIndex, artifact, currentStepDescription) {
        const history = [];
        if (artifact) {
          history.push({ index: stepIndex, artifactPath: artifact });
        }
        return { planId: plan.id, stepIndex, history, activeContext: currentStepDescription ? {
          currentStepDescription,
          recentArtifactsHash: this.hashHistory(history)
        } : void 0 };
      }
      hashHistory(history) {
        const input = JSON.stringify(history.map((h) => h.artifactPath).filter(Boolean));
        let hash = 0;
        for (let i = 0; i < input.length; i++) {
          hash = (hash << 5) - hash + input.charCodeAt(i) | 0;
        }
        return `h_${Math.abs(hash).toString(36)}`;
      }
      /** Call the LLM once and parse response, with configurable timeout. */
      async callLLM(context, model) {
        const client = this._createLLMClient({ provider: "ollama", baseUrl: this._config?.modelProvider?.baseUrl ?? "http://localhost:11434", model });
        const controller = new AbortController();
        setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 6e4).unref();
        let responseText = "";
        try {
          for await (const chunk of client.generateStream(context)) {
            if (controller.signal.aborted) break;
            responseText += chunk;
          }
        } catch (err) {
          if (err.name === "AbortError" || controller.signal.aborted) {
            throw new Error("LLM call timed out");
          }
          throw err;
        }
        return parseAgentResponse(responseText);
      }
      /** Try LLM call once, retry with stricter prompt if first attempt fails to produce valid JSON. */
      async tryWithRetry(context, model) {
        const result = await this.callLLM(context, model);
        if (result) return result;
        const strictContext = { messages: [{ role: "user", content: "Respond with ONLY valid JSON. No markdown, no explanation." }] };
        return this.callLLM(strictContext, model);
      }
      /** Ask the LLM to generate steps for a given task description. */
      async generateSteps(plan, taskDescription) {
        const prompt = this.buildPlanningPrompt(taskDescription);
        let client;
        try {
          client = this._createLLMClient({ provider: "ollama", baseUrl: this._config?.modelProvider?.baseUrl ?? "http://localhost:11434", model: "planner-heavy" });
        } catch (_err) {
        }
        if (client) {
          let responseText = "";
          const controller = new AbortController();
          setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 6e4).unref();
          try {
            for await (const chunk of client.generateStream({ messages: [{ role: "user", content: prompt }] })) {
              if (controller.signal.aborted) break;
              responseText += chunk;
            }
          } catch (_abortErr) {
          }
          const parsed = parseAgentResponse(responseText);
          if (parsed && Array.isArray(parsed.steps)) {
            plan.steps = parsed.steps;
            return;
          }
        }
        plan.steps.push({ index: 0, type: "plan", description: taskDescription, status: "pending" });
      }
      /** Create an LLM client (overridable for tests). */
      _createLLMClient(config) {
        return createLLMClient(config);
      }
      /** Regenerate remaining plan steps when the current step fails (Task 5: §10 Future). */
      async regenerateSteps() {
        const plan = this.currentPlan;
        if (!plan) return null;
        try {
          this._chatView.show("Regenerating plan...");
        } catch (_err) {
        }
        const completedSteps = plan.steps.filter((s) => s.status === "done").map((s) => `[Step ${s.index}] Done \u2014 ${s.resultSummary || "(completed)"}`);
        const prompt = `You are a planning agent. The user wants to accomplish:

"${plan.taskDescription}"

Completed steps so far:
${completedSteps.join("\n")}

Generate new remaining steps as JSON array. Each step must have "type", "description", and "index" fields.
Respond with only a JSON array of steps.`;
        let client;
        try {
          client = this._createLLMClient({ provider: "ollama", baseUrl: this._config?.modelProvider?.baseUrl ?? "", model: "planner-heavy" });
        } catch (_err) {
        }
        if (client) {
          let responseText = "";
          const controller = new AbortController();
          setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 6e4).unref();
          try {
            for await (const chunk of client.generateStream({ messages: [{ role: "user", content: prompt }] })) {
              if (controller.signal.aborted) break;
              responseText += chunk;
            }
          } catch (_abortErr) {
          }
          const parsed = parseAgentResponse(responseText);
          if (parsed && Array.isArray(parsed.steps)) {
            plan.steps = parsed.steps;
            return plan;
          }
        }
        for (const s of plan.steps) {
          if (s.status !== "done") s.status = "failed";
        }
        plan.status = "failed";
        return null;
      }
      /** Build the prompt used when asking the LLM to generate plan steps. */
      buildPlanningPrompt(taskDescription) {
        return `You are a planning agent. The user wants to accomplish:

"${taskDescription}"

Generate 3-5 concrete steps as JSON. Each step must have "type", "description", and "index" fields.
Types: plan, code-gen, test-run, review, refactor.
Respond with only a JSON array of steps.`;
      }
      /** Execute the next pending step of a plan (core loop, with error handling). */
      async executeNextStep(plan) {
        try {
          const nextStep = plan.getPendingStep();
          if (!nextStep) throw new Error("No pending steps to execute");
          if (this._running === false) this._running = true;
          const selectedModel = this._modelSelector.selectFor(nextStep.type);
          buildContext(plan, nextStep.index);
          let responseText = "";
          let parsed = await this.tryWithRetry({ messages: [] }, selectedModel.model);
          if (!parsed) throw new Error("LLM returned unparseable response after retries");
          const resultSummary = parsed.summary ?? "completed";
          const artifactPath = parsed.artifact ?? null;
          nextStep.status = "done";
          plan.currentStepIndex = nextStep.index;
          nextStep.resultSummary = resultSummary;
          nextStep.artifactPath = artifactPath;
          if (!plan.steps.some((s) => s.status === "pending")) {
            plan.status = "completed";
          }
          if (this._stateManager) {
            this._stateManager.savePlan("out", plan);
            try {
              const cp = this.buildCheckpoint(plan, nextStep.index, artifactPath, nextStep.description);
              this._stateManager.saveCheckpoint("out", cp);
            } catch (_err) {
            }
          }
          const artifactMsg = parsed.artifact ? `Artifact: ${parsed.artifact}` : "";
          this._chatView.show(`${artifactMsg} Done.`, artifactPath);
          try {
            this._chatView.showPlanOverview(plan);
          } catch (_err) {
          }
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
async function checkAsync(name, fn) {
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
await checkAsync("executeNextStep saves a checkpoint after successfully completing a step", async () => {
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
await checkAsync("checkpoint contains correct planId and stepIndex (last completed step)", async () => {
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
await checkAsync("checkpoint history includes the new artifact reference", async () => {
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
await checkAsync("on failure path, no checkpoint is saved (partial state not persisted)", async () => {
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
