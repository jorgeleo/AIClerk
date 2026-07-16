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

// src/state-manager/FileManager.ts
import * as fs from "node:fs";
import * as path from "node:path";
function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}
function writeFile(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, "utf-8");
}
function readFile(filePath) {
  return fs.readFileSync(filePath, "utf-8");
}
var init_FileManager = __esm({
  "src/state-manager/FileManager.ts"() {
    "use strict";
  }
});

// src/config/Artifacts.ts
import * as fs2 from "node:fs";
function getArtifactDir(config) {
  return config?.artifactStoragePath;
}
async function ensureArtifactsDir(dir, config) {
  const target = dir || getArtifactDir(config) || "./artifacts";
  try {
    fs2.mkdirSync(target, { recursive: true });
    return true;
  } catch (_err) {
    console.warn(`[AIClerk] Failed to create artifacts directory: ${target}`);
    return false;
  }
}
var init_Artifacts = __esm({
  "src/config/Artifacts.ts"() {
    "use strict";
  }
});

// src/state-manager/GitCheckpoint.ts
import * as fs3 from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
function hasGitRepo(dir) {
  try {
    return fs3.statSync(dir + "/.git").isDirectory();
  } catch (_e) {
    return false;
  }
}
async function listCommits(repoPath, fileRelPath) {
  try {
    const { stdout } = await exec("git", [
      "log",
      "--follow",
      "--pretty=format:%H",
      "--",
      fileRelPath
    ], { cwd: repoPath, timeout: 5e3 });
    return stdout.split("\n").filter(Boolean);
  } catch (_e) {
    return [];
  }
}
async function getBlobContent(repoPath, commitHash, fileRelPath) {
  try {
    const { stdout } = await exec("git", ["show", `${commitHash}:${fileRelPath}`], {
      cwd: repoPath,
      timeout: 5e3
    });
    return stdout;
  } catch (_e) {
    return null;
  }
}
async function restoreCheckpoint(dir, planFile = PLAN_FILE, checkpointFile = CHECKPOINT_FILE) {
  const commits = await listCommits(dir, planFile);
  for (const commit of commits) {
    try {
      const planContent = await getBlobContent(dir, commit, planFile);
      if (!planContent) continue;
      JSON.parse(planContent);
      let checkpointContent;
      try {
        checkpointContent = await getBlobContent(dir, commit, checkpointFile) ?? void 0;
      } catch {
      }
      return { success: true, planContent, checkpointContent };
    } catch (_e) {
    }
  }
  return null;
}
var exec, PLAN_FILE, CHECKPOINT_FILE;
var init_GitCheckpoint = __esm({
  "src/state-manager/GitCheckpoint.ts"() {
    "use strict";
    exec = promisify(execFile);
    PLAN_FILE = "agent-plan.json";
    CHECKPOINT_FILE = "agent-checkpoint.json";
  }
});

// src/state-manager/StateManager.ts
import * as path2 from "node:path";
import * as fs4 from "node:fs/promises";
import * as crypto from "node:crypto";
function saveWithRetry(dir, primary, content) {
  try {
    ensureArtifactsDir(dir);
  } catch (_err) {
  }
  try {
    writeFile(primary, content);
    return;
  } catch (_err1) {
  }
  setTimeout(() => {
    const backup = primary.replace(".json", "-backup.json");
    try {
      writeFile(backup, content);
    } catch (_err2) {
      console.warn("[AIClerk] both savePlan paths failed");
    }
  }, 50);
}
function loadPlan(dir) {
  const filePath = path2.join(dir, PLAN_FILE2);
  try {
    return createPlanFromJson(readFile(filePath));
  } catch (_err) {
    return null;
  }
}
function savePlan(dir, plan) {
  const content = JSON.stringify(plan, null, 2);
  const primary = path2.join(dir, PLAN_FILE2);
  saveWithRetry(dir, primary, content);
}
function loadCheckpoint(dir) {
  const filePath = path2.join(dir, CP_FILE);
  try {
    return JSON.parse(readFile(filePath));
  } catch (_err) {
    return null;
  }
}
function saveCheckpoint(dir, data) {
  const payload = { ...data };
  if (payload.stateSnapshot) {
    payload.stateHash = crypto.createHash("sha256").update(payload.stateSnapshot).digest("hex");
  }
  const content = JSON.stringify(payload, null, 2);
  const primary = path2.join(dir, CP_FILE);
  saveWithRetry(dir, primary, content);
}
async function writeArtifact(workspaceDir, planId, stepIndex, content) {
  const artifactsDir = path2.join(workspaceDir, "artifacts");
  await fs4.mkdir(artifactsDir, { recursive: true });
  const fileName = `step_${planId}_${stepIndex}.txt`;
  await writeFile(path2.join(artifactsDir, fileName), content);
}
var PLAN_FILE2, CP_FILE, StateManager;
var init_StateManager = __esm({
  "src/state-manager/StateManager.ts"() {
    "use strict";
    init_FileManager();
    init_PlanModel();
    init_Artifacts();
    init_GitCheckpoint();
    PLAN_FILE2 = "agent-plan.json";
    CP_FILE = "agent-checkpoint.json";
    StateManager = class {
      constructor(_dir) {
        this._dir = _dir;
      }
      /** Return the workspace directory that backs this StateManager instance. */
      getDir() {
        return this._dir;
      }
      get planPath() {
        return path2.join(this._dir, PLAN_FILE2);
      }
      get checkpointPath() {
        return path2.join(this._dir, CP_FILE);
      }
      loadPlan() {
        return loadPlan(this._dir);
      }
      savePlan(dir, plan) {
        savePlan(dir, plan);
      }
      loadCheckpoint() {
        return loadCheckpoint(this._dir);
      }
      saveCheckpoint(dir, data) {
        saveCheckpoint(dir, data);
      }
      /** Recover from git history when local files are corrupted or missing. */
      async recoverFromGit() {
        if (!hasGitRepo(this._dir)) return null;
        const result = await restoreCheckpoint(this._dir, PLAN_FILE2, CP_FILE);
        if (result) {
          try {
            return createPlanFromJson(result.planContent);
          } catch {
          }
        }
        return null;
      }
      /** Check whether this StateManager's directory is a git repo. */
      hasGitRepo() {
        return hasGitRepo(this._dir);
      }
    };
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
            return this._opts.customPlanner ? { model: this._opts.customPlanner } : { model: "planner-heavy" };
          case "code-gen":
          case "refactor":
            return this._opts.customCoder ? { model: this._opts.customCoder } : { model: "coder-light" };
          case "test-run":
          case "review":
            return { model: "light" };
          default:
            return this._opts.customInline ? { model: this._opts.customInline } : { model: "inline-fast" };
        }
      }
      selectOverride() {
        switch (true) {
          case !!this._opts.customInline:
            return { model: this._opts.customInline };
          case !!this._opts.customCoder:
            return { model: this._opts.customCoder };
          default:
            if (!this._opts.autoSwitch && !!this._opts.customPlanner) {
              return { model: this._opts.customPlanner };
            }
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
function buildSummarizedHistory(plan, limit) {
  const completed = plan.steps.filter((s) => s.status === "done");
  if (completed.length <= limit) return completed.map(stepToSummaryLine);
  const recent = completed.slice(-limit);
  const prunedCount = completed.length - limit;
  const lines = [];
  if (prunedCount > 0) {
    const firstIdx = completed[0].index;
    const lastPruned = completed[completed.length - limit - 1].index;
    lines.push(
      `[Context] Steps ${firstIdx}\u2013${lastPruned}: pruned (${prunedCount} steps summarized in artifacts)`
    );
  }
  for (const s of recent) {
    lines.push(stepToSummaryLine(s));
  }
  return lines;
  function stepToSummaryLine(s) {
    if (s.status === "done") return s.resultSummary ? `[Step ${s.index}] Done \u2014 ${s.resultSummary}` : `[Step ${s.index}] Done`;
    if (s.status === "failed") return `[Step ${s.index}] Failed`;
    return `[Step ${s.index}] In progress`;
  }
}
function buildContext(plan, stepIndex, _options) {
  const messages = [];
  messages.push(`Task: ${plan.taskDescription}`);
  const limit = _options?.maxDetailedSummarySteps ?? DEFAULT_MAX_DETAILED_SUMMARY_STEPS;
  messages.push(...buildSummarizedHistory(plan, limit));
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
var MAX_ARTIFACTS_IN_CONTEXT, DEFAULT_MAX_DETAILED_SUMMARY_STEPS;
var init_ContextBuilder = __esm({
  "src/context-builder/ContextBuilder.ts"() {
    "use strict";
    MAX_ARTIFACTS_IN_CONTEXT = 5;
    DEFAULT_MAX_DETAILED_SUMMARY_STEPS = 10;
  }
});

// src/llm-client/LLMClient.ts
function contextMessages(context) {
  if (typeof context === "string") return [{ role: "user", content: context }];
  const values = Array.isArray(context) ? context : context?.messages;
  if (!Array.isArray(values)) return [];
  return values.flatMap((value) => {
    if (typeof value === "string") return [{ role: "user", content: value }];
    if (typeof value?.role !== "string" || typeof value?.content !== "string") return [];
    return [{ role: value.role, content: value.content }];
  });
}
var init_LLMClient = __esm({
  "src/llm-client/LLMClient.ts"() {
    "use strict";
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
    init_LLMClient();
    OllamaClient = class {
      constructor(config) {
        this._config = config;
      }
      getConfig() {
        return this._config;
      }
      /** Build the URL for an Ollama streaming request. */
      buildUrl() {
        const base = this._config.baseUrl.replace(/\/+$/, "");
        return `${base}/api/generate?stream=true`;
      }
      async *generateStream(context, signal) {
        const url = this.buildUrl();
        const prompt = contextMessages(context).map((message) => message.role === "system" ? `${message.content}

` : message.content).join("");
        const body = JSON.stringify({
          model: this._config.model,
          prompt,
          stream: true
        });
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal
        });
        if (!response.ok) {
          throw new Error(`Ollama request failed (${response.status}): ${await response.text()}`);
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const text = decoder.decode(value);
            for (const line of text.split("\n")) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                const parsed = JSON.parse(trimmed);
                if (parsed.response !== void 0 && !parsed.done) {
                  yield parsed.response;
                } else if (parsed.done) {
                  if (parsed.response) yield parsed.response;
                }
              } catch (_err) {
              }
            }
          }
        } finally {
          reader.releaseLock();
        }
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
    init_LLMClient();
    LMStudioClient = class {
      constructor(config) {
        this._config = config;
      }
      getConfig() {
        return this._config;
      }
      buildUrl() {
        const base = this._config.baseUrl.replace(/\/+$/, "");
        return `${base}/v1/chat/completions?stream=true`;
      }
      async *generateStream(context, signal) {
        const url = this.buildUrl();
        const messages = contextMessages(context);
        const body = JSON.stringify({
          model: this._config.model,
          messages,
          stream: true
        });
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal
        });
        if (!response.ok) {
          throw new Error(`LM Studio request failed (${response.status}): ${await response.text()}`);
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const text = decoder.decode(value);
            for (const line of text.split("\n")) {
              const trimmed = line.trim();
              if (!trimmed || !trimmed.startsWith("data: ")) continue;
              const dataStr = trimmed.slice(6);
              if (dataStr === "[DONE]") break;
              try {
                const parsed = JSON.parse(dataStr);
                const delta = parsed?.choices?.[0]?.delta;
                if (delta && typeof delta.content === "string" && delta.content) {
                  yield delta.content;
                }
              } catch (_err) {
              }
            }
          }
        } finally {
          reader.releaseLock();
        }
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
function appendSystemMessage(context, content) {
  const systemMessage = { role: "system", content };
  if (Array.isArray(context)) return [...context, systemMessage];
  if (Array.isArray(context?.messages)) {
    return { ...context, messages: [...context.messages, systemMessage] };
  }
  if (typeof context === "string") {
    return { messages: [{ role: "user", content: context }, systemMessage] };
  }
  return { messages: [systemMessage] };
}
function isAbortError(error, controller) {
  return controller.signal.aborted || error?.name === "AbortError";
}
var ModelSelector2, MockStateManager, FailingStateManager, AgentOrchestrator;
var init_AgentOrchestrator = __esm({
  "src/orchestrator/AgentOrchestrator.ts"() {
    "use strict";
    init_PlanModel();
    init_StateManager();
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
      getDir() {
        return "";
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
      constructor(context, chatView, stateManager, modelSelector, config, smDir, ttsrManager) {
        this._running = false;
        // Test injectable mock client.
        this._mockLLMClient = null;
        this.currentPlan = null;
        this._context = context;
        this._chatView = chatView;
        if (smDir) {
          this._stateManager = new StateManager(smDir);
        } else {
          this._stateManager = stateManager ?? null;
        }
        this._config = config;
        this._ttsrManager = ttsrManager;
        const selector = modelSelector ?? new ModelSelector2({ autoSwitch: true });
        if (config?.modelSelection?.customCoder) {
          selector.customPlanner = config.modelSelection.customCoder;
        }
        if (config?.modelSelection?.customInline) {
          selector.customInline = config.modelSelection.customInline;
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
        while (this._running && plan.status === "executing") {
          const result = await this.executeNextStep(plan);
          if (result.status === "failed") {
            plan.status = "failed";
            break;
          }
          if (!this._running) break;
        }
        plan.status = this._running ? "completed" : plan.status;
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
        const client = this._mockLLMClient ?? this._createLLMClient({
          provider: "ollama",
          baseUrl: this._config?.modelProvider?.baseUrl ?? "http://localhost:11434",
          model
        });
        let currentContext = context;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          this._ttsrManager?.resetBuffer();
          const result = await this.runStreamAttempt(client, currentContext);
          if (result.matchedRules.length === 0) return parseAgentResponse(result.responseText);
          this._ttsrManager.markInjected(result.matchedRules);
          const injection = this._ttsrManager.buildInjectionText(result.matchedRules);
          currentContext = appendSystemMessage(currentContext, injection);
        }
        throw new Error("Stream abort rules exceeded the retry limit");
      }
      async runStreamAttempt(client, context) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 6e4);
        timeout.unref();
        let responseText = "";
        let matchedRules = [];
        try {
          for await (const chunk of client.generateStream(context, controller.signal)) {
            if (controller.signal.aborted) throw new Error("LLM call timed out");
            matchedRules = this._ttsrManager?.checkDelta(chunk, "text") ?? [];
            if (matchedRules.length > 0) {
              controller.abort();
              break;
            }
            responseText += chunk;
          }
        } catch (err) {
          if (matchedRules.length === 0 && isAbortError(err, controller)) throw new Error("LLM call timed out");
          if (matchedRules.length === 0) throw err;
        } finally {
          clearTimeout(timeout);
        }
        return { responseText, matchedRules };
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
        let client = this._mockLLMClient ?? null;
        try {
          if (!client) {
            client = this._createLLMClient({ provider: "ollama", baseUrl: this._config?.modelProvider?.baseUrl ?? "http://localhost:11434", model: "planner-heavy" });
          }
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
        let client = this._mockLLMClient ?? null;
        try {
          if (!client) {
            client = this._createLLMClient({ provider: "ollama", baseUrl: this._config?.modelProvider?.baseUrl ?? "", model: "planner-heavy" });
          }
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
      /** Public API for UI to regenerate the current plan mid-execution (Task 12). */
      async regenerateCurrentPlan() {
        const plan = this.currentPlan;
        if (!plan || plan.status !== "executing") return null;
        const regenerated = await this.regenerateSteps();
        if (regenerated) {
          try {
            this._chatView.show("Plan regenerated successfully.");
          } catch {
          }
          try {
            this._chatView.showPlanOverview(regenerated);
          } catch {
          }
        } else {
          try {
            this._chatView.show("Regeneration failed \u2014 plan marked as failed.");
          } catch {
          }
        }
        return regenerated;
      }
      /** Execute the next pending step of a plan (core loop, with error handling). */
      async executeNextStep(plan) {
        try {
          const nextStep = plan.getPendingStep();
          if (!nextStep) throw new Error("No pending steps to execute");
          if (this._running === false) this._running = true;
          const selectedModel = this._modelSelector.selectFor(nextStep.type);
          const ctx = buildContext(plan, nextStep.index);
          let responseText = "";
          this._ttsrManager?.startTurn();
          let parsed = await this.tryWithRetry(ctx, selectedModel.model);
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
          if (parsed && parsed.artifact && artifactPath && this._stateManager) {
            try {
              await writeArtifact(this._stateManager.getDir(), plan.id, nextStep.index, JSON.stringify(parsed));
            } catch (_err) {
            }
          }
          if (this._stateManager) {
            this._stateManager.savePlan("out", plan);
            try {
              const cp = this.buildCheckpoint(plan, nextStep.index, artifactPath, nextStep.description);
              cp.stateSnapshot = JSON.stringify({
                status: plan.status,
                currentStepIndex: plan.currentStepIndex
              });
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
import * as fs5 from "node:fs";
import * as os from "node:os";
import * as path3 from "node:path";
var tmpDir = fs5.mkdtempSync(path3.join(os.tmpdir(), "b1-test-"));
function cleanup() {
  try {
    fs5.rmSync(tmpDir, { recursive: true });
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
