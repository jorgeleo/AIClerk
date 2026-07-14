import type { ModelConfig } from '../llm-client/LLMClient';
import type { StepType } from '../state-manager/PlanValidator';

export interface SelectedModel { model: string; config?: Partial<ModelConfig> }

interface ModelSelectorOptions {
  autoSwitch: boolean;
  customPlanner?: string;
}

/** Decide which model to use per step. */
export class ModelSelector {
  constructor(private _opts: ModelSelectorOptions) {}

  selectFor(stepType: StepType): SelectedModel {
    if (!this._opts.autoSwitch) return this.selectOverride();
    switch (stepType) {
      case 'plan': return { model: 'planner-heavy' };
      case 'code-gen':
      case 'refactor': return { model: 'coder-light' };
      case 'test-run':
      case 'review': return { model: 'light' };
      default: return { model: 'inline-fast' };
    }
  }

  private selectOverride(): SelectedModel {
    switch (true) {
      case !!this._opts.customPlanner:
        return { model: this._opts.customPlanner! };
      default: return { model: 'default' };
    }
  }
}
