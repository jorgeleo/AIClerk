import * as vscode from 'vscode';
import { Plan, createPlan } from '../state-manager/PlanModel';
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
  loadPlan() { return this.savedPlan ?? (this as unknown as Record<string, any>).initialPlan; }
  savePlan(_dir: string, plan: Plan): void { this.savedPlan = plan; }
  saveCheckpoint(_dir: string, _data: CheckpointData): void {}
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
    const plan = createPlan('new-plan', taskDescription);
    this._chatView.show(`Plan started: "${taskDescription}"`);
  }

  stop(): void { this._running = false; }
  dispose(): void { this.stop(); }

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

      // Step 3 — Call LLM client.
      const llmClient = createLLMClient({ provider: 'ollama', baseUrl: '', model: selectedModel.model });

      let responseText = '';
      for await (const chunk of llmClient.generateStream({ messages: [] })) {
        responseText += chunk;
      }

      // Step 4 — Parse structured output from the LLM.
      const parsed = parseAgentResponse(responseText);
      if (!parsed) throw new Error('LLM returned unparseable response');

      // Step 5 — Update step status and artifact reference.
      nextStep.status = 'done';
      nextStep.resultSummary = (parsed.summary as string) ?? 'completed';
      nextStep.artifactPath = (parsed.artifact as string) ?? null;

      // Step 6 — Persist state via injected StateManager (if present).
      if (this._stateManager) {
        this._stateManager.savePlan('out', plan);
      }

      const artifactMsg = parsed.artifact ? `Artifact: ${parsed.artifact}` : '';
      return { status: 'completed', message: `${artifactMsg} Done.`, artifactPath: nextStep.artifactPath };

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
