import * as vscode from 'vscode';
import { Plan, createPlan, type PlanStep } from '../state-manager/PlanModel';
import { saveCheckpoint } from '../state-manager/StateManager';
import { type CheckpointData } from '../state-manager/CheckpointModel';
import { ModelSelector as _ModelSelectorType, SelectedModel } from './ModelSelector';

// Re-export for convenience in tests.
export const ModelSelector = _ModelSelectorType;
import { parseAgentResponse } from './ResponseParser';
import { buildContext } from '../context-builder/ContextBuilder';
import { createLLMClient } from '../llm-client/LLMClientFactory';

export interface ChatWebView { show(message: string, artifactPath?: string | null): void; }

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

  constructor(
    context: vscode.ExtensionContext,
    chatView: ChatWebView,
    stateManager?: MockStateManager,
    modelSelector?: _ModelSelectorType,
  ) {
    this._context = context;
    this._chatView = chatView;
    this._stateManager = stateManager ?? null;
    this._modelSelector = modelSelector ?? new ModelSelector({ autoSwitch: true });
  }

  async startPlan(taskDescription: string): Promise<void> {
    const plan = createPlan('plan-' + Date.now(), taskDescription);
    
    // Call LLM to generate steps for this task.
    await this.generateSteps(plan, taskDescription);

    plan.status = 'executing';
    this.currentPlan = plan;
    this._chatView.show(`Plan created: "${taskDescription}" with ${plan.steps.length} step(s)`);
  }

  currentPlan: Plan | null = null;

  stop(): void { this._running = false; }
  dispose(): void { this.stop(); }

  /** Build checkpoint data after completing a step. */
  private buildCheckpoint(plan: Plan, stepIndex: number, artifact?: string | null): CheckpointData {
    const history: Array<{ index: number; artifactPath: string }> = [];
    if (artifact) {
      history.push({ index: stepIndex, artifactPath: artifact });
    }
    return { planId: plan.id, stepIndex, history };
  }

  /** Call the LLM once and parse response. */
  private async callLLM(context: any, model: string): Promise<any> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const client = this._createLLMClient({ provider: 'ollama', baseUrl: '', model } as any);
    let responseText = '';
    for await (const chunk of client.generateStream(context)) {
      responseText += chunk;
    }
    return parseAgentResponse(responseText);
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let client: any;
    try {
      client = this._createLLMClient({ provider: 'ollama', baseUrl: '', model: 'planner-heavy' });
    } catch (_err) { /* LLM unavailable — fallback below */ }

    if (client) {
      let responseText = '';
      for await (const chunk of client.generateStream({ messages: [{ role: 'user', content: prompt }] })) {
        responseText += chunk;
      }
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

  /** Build the prompt used when asking the LLM to generate plan steps. */
  private buildPlanningPrompt(taskDescription: string): string {
    return (
      `You are a planning agent. The user wants to accomplish:\n\n"${taskDescription}"\n\n` +
      'Generate 3-5 concrete steps as JSON. Each step must have "type", "description", and "index" fields.\n' +
      'Types: plan, code-gen, test-run, review, refactor.\n' +
      'Respond with only a JSON array of steps.'
    );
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

      // Step 2 — Build context (plan summary + recent artifacts).
      buildContext(plan, nextStep.index);

      // Step 3 — Call LLM client (with retry on parse failure).
      let responseText = '';
      let parsed = await this.tryWithRetry({ messages: [] }, selectedModel.model);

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

      // Step 6 — Persist state via injected StateManager (if present).
      if (this._stateManager) {
        this._stateManager.savePlan('out', plan);

        // Save checkpoint after successful step completion.
        try {
          const cp = this.buildCheckpoint(plan, nextStep.index, artifactPath);
          this._stateManager.saveCheckpoint('out', cp);
        } catch (_err) { /* best-effort; don't fail the whole step */ }
      }

      const artifactMsg = parsed.artifact ? `Artifact: ${parsed.artifact}` : '';

      // Notify chat view with result and artifact path.
      this._chatView.show(`${artifactMsg} Done.`, artifactPath);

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
