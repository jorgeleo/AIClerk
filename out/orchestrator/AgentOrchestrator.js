"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentOrchestrator = void 0;
class AgentOrchestrator {
    constructor(context, chatView) {
        this._running = false;
        this._context = context;
    }
    async startPlan(taskDescription) { }
    stop() {
        this._running = false;
    }
    dispose() {
        this.stop();
    }
}
exports.AgentOrchestrator = AgentOrchestrator;
//# sourceMappingURL=AgentOrchestrator.js.map