import * as vscode from 'vscode';
import { Plan, createPlan, type PlanStep } from '../state-manager/PlanModel';
import { StateManager, writeArtifact } from '../state-manager/StateManager';
import { type CheckpointData } from '../state-manager/CheckpointModel';
import { ModelSelector as _ModelSelectorType, SelectedModel } from './ModelSelector';

// Re-export for convenience in tests.
export const ModelSelector = _ModelSelectorType;
import { parseAgentResponse } from './ResponseParser';
import { buildContext } from '../context-builder/ContextBuilder';
import { createLLMClient } from '../llm-client/LLMClientFactory';
import type { AgentConfig } from '../config/AgentConfig';
import { TtsrManager } from '../stream-abort-rules/TtsrManager';

interface StreamAttempt {
  responseText: string;
  matchedRules: string[];
}

function appendSystemMessage(context: any, content: string): any {
  const systemMessage = { role: 'system', content };
  if (Array.isArray(context)) return [...context, systemMessage];
  if (Array.isArray(context?.messages)) {
    return { ...context, messages: [...context.messages, systemMessage] };
  }
  if (typeof context === 'string') {
    return { messages: [{ role: 'user', content: context }, systemMessage] };
  }
  return { messages: [systemMessage] };
}

function isAbortError(error: unknown, controller: AbortController): boolean {
  return controller.signal.aborted || (error as Error)?.name === 'AbortError';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ChatWebView { show(message: string, artifactPath?: string | null): void; showPlanOverview(plan: any): void; }

/** Result of executing a single step. */
export interface PlanExecutionResult {
  status: 'completed' | 'failed' | 'skipped';
  message: string;
  artifactPath?: string | null;
}

// --- Mock state managers for tests ---

/** A mock state manager that stores the last saved plan in memory. */
export class MockStateManager {
  savedPlan: Plan | null = null;
  savedCheckpoint: CheckpointData | null = null;

  loadPlan() { return this.savedPlan ?? (this as unknown as Record<string, any>).initialPlan; }
  savePlan(_dir: string, plan: Plan): void { this.savedPlan = plan; }
  saveCheckpoint(_dir: string, data: CheckpointData): void { this.savedCheckpoint = data; }
  getDir(): string { return ''; }
}

/** A mock state manager that always throws in savePlan (failure path tests). */
export class FailingStateManager extends MockStateManager {
  constructor() { super(); }
  savePlan(_dir: string, _plan: Plan): void { throw new Error('simulated LLM failure'); }
}

// --- Main orchestrator with error handling ---

/** The core orchestration loop. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class AgentOrchestrator {
  private _running = false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _context: any;
  private _chatView: ChatWebView;
  private _stateManager: MockStateManager | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _modelSelector: any;
  private _config?: AgentConfig;
  private readonly _ttsrManager?: TtsrManager;
  // Test injectable mock client.
  _mockLLMClient: any = null;

  constructor(
    context: vscode.ExtensionContext,
    chatView: ChatWebView,
    stateManager?: MockStateManager | StateManager,
    modelSelector?: _ModelSelectorType,
    config?: AgentConfig,
    smDir?: string, // Workspace directory for real StateManager (Task 10).
    ttsrManager?: TtsrManager,
  ) {
    this._context = context;
    this._chatView = chatView;

    if (smDir) {
      // Production path: create real StateManager.
      this._stateManager = new StateManager(smDir) as unknown as MockStateManager;
    } else {
      this._stateManager = (stateManager ?? null) as any;
    }
    this._config = config;
    this._ttsrManager = ttsrManager;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const selector: any = modelSelector ?? new ModelSelector({ autoSwitch: true });
    if (config?.modelSelection?.customCoder) {
      selector.customPlanner = config.modelSelection.customCoder;
    }
    if (config?.modelSelection?.customInline) {
      selector.customInline = config.modelSelection.customInline;
    }
    this._modelSelector = selector;
  }

  async startPlan(taskDescription: string): Promise<void> {
    const plan = createPlan('plan-' + Date.now(), taskDescription);

    // Step A — generate steps via LLM.
    await this.generateSteps(plan, taskDescription);

    plan.status = 'executing';
    this.currentPlan = plan;
    this._chatView.show(`Plan created: "${taskDescription}" with ${plan.steps.length} step(s)`);

    // H1: Show the generated steps overview in chat panel.
    try { this._chatView.showPlanOverview(plan); } catch (_err) { /* panel disposed — ignore */ }

    // Step C — loop: execute next pending step until done, stopped, or failed.
    while (this._running && plan.status === 'executing') {
      const result = await this.executeNextStep(plan);
      if (result.status === 'failed') {
        plan.status = 'failed';
        break;
      }
      // Check stop signal between steps so user can cancel mid-plan.
      if (!this._running) break;
    }

    // Mark as completed if we ran to the end without being stopped.
    plan.status = this._running ? 'completed' : plan.status;
  }

  currentPlan: Plan | null = null;

  stop(): void { this._running = false; }
  dispose(): void { this.stop(); }

  /** Build checkpoint data after completing a step. */
  private buildCheckpoint(
    plan: Plan,
    stepIndex: number,
    artifact?: string | null,
    currentStepDescription?: string,
  ): CheckpointData {
    const history: Array<{ index: number; artifactPath: string }> = [];
    if (artifact) {
      history.push({ index: stepIndex, artifactPath: artifact });
    }
    return { planId: plan.id, stepIndex, history, activeContext: currentStepDescription ? {
      currentStepDescription,
      recentArtifactsHash: this.hashHistory(history),
    } : undefined };
  }

  private hashHistory(history: Array<{ index: number; artifactPath: string }>): string {
    const input = JSON.stringify(history.map((h) => h.artifactPath).filter(Boolean));
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      hash = ((hash << 5) - hash + input.charCodeAt(i)) | 0;
    }
    return `h_${Math.abs(hash).toString(36)}`;
  }

  /** Call the LLM once and parse response, with configurable timeout. */
  private async callLLM(context: any, model: string): Promise<any> {
    const client = this._mockLLMClient ?? this._createLLMClient({
      provider: 'ollama', baseUrl: this._config?.modelProvider?.baseUrl ?? 'http://localhost:11434', model,
    } as any);
    let currentContext = context;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      this._ttsrManager?.resetBuffer();
      const result = await this.runStreamAttempt(client, currentContext);
      if (result.matchedRules.length === 0) return parseAgentResponse(result.responseText);
      this._ttsrManager!.markInjected(result.matchedRules);
      const injection = this._ttsrManager!.buildInjectionText(result.matchedRules);
      currentContext = appendSystemMessage(currentContext, injection);
    }
    throw new Error('Stream abort rules exceeded the retry limit');
  }

  private async runStreamAttempt(client: any, context: any): Promise<StreamAttempt> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 60_000);
    timeout.unref();
    let responseText = '';
    let matchedRules: string[] = [];
    try {
      for await (const chunk of client.generateStream(context, controller.signal)) {
        if (controller.signal.aborted) throw new Error('LLM call timed out');
        matchedRules = this._ttsrManager?.checkDelta(chunk, 'text') ?? [];
        if (matchedRules.length > 0) {
          controller.abort();
          break;
        }
        responseText += chunk;
      }
    } catch (err: unknown) {
      if (matchedRules.length === 0 && isAbortError(err, controller)) throw new Error('LLM call timed out');
      if (matchedRules.length === 0) throw err;
    } finally {
      clearTimeout(timeout);
    }
    return { responseText, matchedRules };
  }

  /** Try LLM call once, retry with stricter prompt if first attempt fails to produce valid JSON. */
  private async tryWithRetry(context: any, model: string): Promise<any> {
    const result = await this.callLLM(context, model);
    if (result) return result;

    // Retry with a stricter prompt asking for pure JSON output.
    const strictContext = { messages: [{ role: 'user', content: 'Respond with ONLY valid JSON. No markdown, no explanation.' }] };
    return this.callLLM(strictContext, model);
  }

  /** Ask the LLM to generate steps for a given task description. */
  private async generateSteps(plan: Plan, taskDescription: string): Promise<void> {
    const prompt = this.buildPlanningPrompt(taskDescription);

    // Use mock client if injected (for tests).
    let client = this._mockLLMClient ?? null;
    try {
      if (!client) {
        client = this._createLLMClient({ provider: 'ollama', baseUrl: this._config?.modelProvider?.baseUrl ?? 'http://localhost:11434', model: 'planner-heavy' });
      }
    } catch (_err) { /* LLM unavailable — fallback below */ }

    if (client) {
      let responseText = '';
      // I1: AbortController timeout for generateSteps too.
      const controller = new AbortController();
      setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 60_000).unref();
      try {
        for await (const chunk of client.generateStream({ messages: [{ role: 'user', content: prompt }] })) {
          if (controller.signal.aborted) break;
          responseText += chunk;
        }
      } catch (_abortErr) { /* timeout during step generation — fall through to fallback */ }
      const parsed = parseAgentResponse(responseText);
      if (parsed && Array.isArray(parsed.steps)) {
        plan.steps = parsed.steps as PlanStep[];
        return;
      }
    }

    // Fallback: single step.
    plan.steps.push({ index: 0, type: 'plan', description: taskDescription, status: 'pending' });
  }

  /** Create an LLM client (overridable for tests). */
  protected _createLLMClient(config: any): any {
    return createLLMClient(config);
  }

  /** Regenerate remaining plan steps when the current step fails (Task 5: §10 Future). */
  async regenerateSteps(): Promise<Plan | null> {
    const plan = this.currentPlan;
    if (!plan) return null;

    // Notify chat view of regeneration start.
    try { this._chatView.show('Regenerating plan...'); } catch (_err) {}

    // Build context: completed steps + failure info.
    const completedSteps = plan.steps
      .filter(s => s.status === 'done')
      .map(s => `[Step ${s.index}] Done — ${s.resultSummary || '(completed)'}`);

    const prompt = (
      `You are a planning agent. The user wants to accomplish:\n\n"${plan.taskDescription}"\n\n` +
      `Completed steps so far:\n${completedSteps.join('\n')}\n\n` +
      'Generate new remaining steps as JSON array. Each step must have "type", "description", and "index" fields.\n' +
      'Respond with only a JSON array of steps.'
    );

    // Call planner model with failure context.
    let client = this._mockLLMClient ?? null;
    try {
      if (!client) {
        client = this._createLLMClient({ provider: 'ollama', baseUrl: this._config?.modelProvider?.baseUrl ?? '', model: 'planner-heavy' });
      }
    } catch (_err) {}

    if (client) {
      let responseText = '';
      const controller = new AbortController();
      setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 60_000).unref();
      try {
        for await (const chunk of client.generateStream({ messages: [{ role: 'user', content: prompt }] })) {
          if (controller.signal.aborted) break;
          responseText += chunk;
        }
      } catch (_abortErr) {}

      const parsed = parseAgentResponse(responseText);
      if (parsed && Array.isArray(parsed.steps)) {
        // Replace old steps with regenerated ones, preserving the currentStepIndex.
        plan.steps = parsed.steps as PlanStep[];
        return plan;
      }
    }

    // Regeneration failed — mark remaining (non-done) steps as failed and set status to 'failed'.
    for (const s of plan.steps) {
      if (s.status !== 'done') s.status = 'failed';
    }
    plan.status = 'failed';
    return null;
  }

  /** Build the prompt used when asking the LLM to generate plan steps. */
  private buildPlanningPrompt(taskDescription: string): string {
    return (
      `You are a planning agent. The user wants to accomplish:\n\n"${taskDescription}"\n\n` +
      'Generate 3-5 concrete steps as JSON. Each step must have "type", "description", and "index" fields.\n' +
      'Types: plan, code-gen, test-run, review, refactor.\n' +
      'Respond with only a JSON array of steps.'
    );
  }

  /** Public API for UI to regenerate the current plan mid-execution (Task 12). */
  async regenerateCurrentPlan(): Promise<Plan | null> {
    const plan = this.currentPlan;
    if (!plan || plan.status !== 'executing') return null;

    // Call LLM with completed steps + failure context.
    const regenerated = await this.regenerateSteps();
    if (regenerated) {
      try { this._chatView.show('Plan regenerated successfully.'); } catch {}
      try { this._chatView.showPlanOverview(regenerated); } catch {}
    } else {
      try { this._chatView.show('Regeneration failed — plan marked as failed.'); } catch {}
    }
    return regenerated;
  }

  /** Execute the next pending step of a plan (core loop, with error handling). */
  async executeNextStep(plan: Plan): Promise<PlanExecutionResult> {
    try {
      const nextStep = plan.getPendingStep();
      if (!nextStep) throw new Error('No pending steps to execute');
      if (this._running === false) this._running = true;

      // Step 1 — Select model for this step.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const selectedModel: SelectedModel = (this._modelSelector as any).selectFor(nextStep.type);

      // Step 2 — Build context (plan summary + recent artifacts) and use it.
      const ctx = buildContext(plan, nextStep.index);

      // Step 3 — Call LLM client with built context (with retry on parse failure).
      let responseText = '';
      this._ttsrManager?.startTurn();
      let parsed = await this.tryWithRetry(ctx, selectedModel.model);

      if (!parsed) throw new Error('LLM returned unparseable response after retries');

      // Step 5 — Update step status, artifact reference, and plan progress.
      const resultSummary = (parsed.summary as string) ?? 'completed';
      const artifactPath = (parsed.artifact as string) ?? null;
      nextStep.status = 'done';
      plan.currentStepIndex = nextStep.index;
      nextStep.resultSummary = resultSummary;
      nextStep.artifactPath = artifactPath;

      // Check if all steps are done and transition plan status.
      if (!plan.steps.some(s => s.status === 'pending')) {
        plan.status = 'completed';
      }

      // Step 5b — Write artifacts to disk (I3).
      if (parsed && parsed.artifact && artifactPath && this._stateManager) {
        try {
          await writeArtifact(this._stateManager.getDir(), plan.id, nextStep.index, JSON.stringify(parsed));
        } catch (_err) { /* best-effort */ }
      }

      // Step 6 — Persist state via injected StateManager (if present). I2: sync with retry.
      if (this._stateManager) {
        this._stateManager.savePlan('out', plan);

        try {
          const cp = this.buildCheckpoint(plan, nextStep.index, artifactPath, nextStep.description);
          // Include a snapshot of the current step in checkpoint for recovery.
          cp.stateSnapshot = JSON.stringify({
            status: plan.status,
            currentStepIndex: plan.currentStepIndex,
          });
          this._stateManager.saveCheckpoint('out', cp);
        } catch (_err) { /* don't fail the whole step */ }
      }

      const artifactMsg = parsed.artifact ? `Artifact: ${parsed.artifact}` : '';

      // Notify chat view with step result and updated plan overview (H2).
      this._chatView.show(`${artifactMsg} Done.`, artifactPath);
      try { this._chatView.showPlanOverview(plan); } catch (_err) { /* panel disposed — ignore */ }

      return { status: 'completed', message: `${artifactMsg} Done.`, artifactPath };

    } catch (err) {
      // Log errors to VS Code output channel for debugging.
      if (!this._context || !this._context.logError) {
        console.error('Agent error:', err);
      } else {
        this._context.logError(String(err));
      }

      return { status: 'failed', message: `Step failed: ${String(err)}`, artifactPath: null };
    }
  }
}
