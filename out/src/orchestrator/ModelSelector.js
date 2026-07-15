"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModelSelector = void 0;
/** Decide which model to use per step. */
class ModelSelector {
    constructor(_opts) {
        this._opts = _opts;
    }
    selectFor(stepType) {
        if (!this._opts.autoSwitch)
            return this.selectOverride();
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
                return { model: 'default' };
        }
    }
}
exports.ModelSelector = ModelSelector;
//# sourceMappingURL=ModelSelector.js.map