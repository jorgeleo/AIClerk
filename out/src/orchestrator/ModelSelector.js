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
        switch (stepType) {
            case 'plan': return { model: 'planner-heavy' };
            case 'code-gen':
            case 'refactor': return { model: 'coder-light' };
            case 'test-run':
            case 'review': return { model: 'light' };
            default: return { model: 'inline-fast' };
        }
    }
    selectOverride() {
        switch (true) {
            case !!this._opts.customPlanner:
                return { model: this._opts.customPlanner };
            default: return { model: 'default' };
        }
    }
}
exports.ModelSelector = ModelSelector;
//# sourceMappingURL=ModelSelector.js.map