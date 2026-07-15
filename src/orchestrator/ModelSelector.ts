import type { ModelConfig } from '../llm-client/LLMClient';
import type { StepType } from '../state-manager/PlanValidator';

export interface SelectedModel { model: string; config?: Partial<ModelConfig> }

interface ModelSelectorOptions {
  autoSwitch: boolean;
  customPlanner?: string | null;
  customCoder?: string | null;
  customInline?: string | null;
}

/** Decide which model to use per step. */
export class ModelSelector {
  constructor(private _opts: ModelSelectorOptions) {}

  selectFor(stepType: StepType): SelectedModel {
    if (!this._opts.autoSwitch) return this.selectOverride();

    // User override takes priority over heuristic.
    switch (stepType) {
      case 'plan': return this._opts.customPlanner ? { model: this._opts.customPlanner } : { model: 'planner-heavy' };
      case 'code-gen':
      case 'refactor': return this._opts.customCoder ? { model: this._opts.customCoder } : { model: 'coder-light' };
      case 'test-run':
      case 'review': return { model: 'light' };
      default: return this._opts.customInline ? { model: this._opts.customInline } : { model: 'inline-fast' };
    }
  }

  private selectOverride(): SelectedModel {
    switch (true) {
      case !!this._opts.customInline:
        return { model: this._opts.customInline! };
      case !!this._opts.customCoder:
        return { model: this._opts.customCoder! };
      default:
        if (!this._opts.autoSwitch && !!this._opts.customPlanner) {
          return { model: this._opts.customPlanner! };
        }
        return { model: 'default' };
    }
  }
}
