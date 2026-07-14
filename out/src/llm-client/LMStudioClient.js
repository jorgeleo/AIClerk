"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LMStudioClient = void 0;
exports.createLMStudioClient = createLMStudioClient;
function createLMStudioClient(config) {
    return new LMStudioClient(config);
}
/** Mock implementation of the LM Studio client (no external deps). */
class LMStudioClient {
    constructor(config) {
        this._config = config;
    }
    getConfig() { return this._config; }
    async *generateStream() {
        yield JSON.stringify({ artifact: 'step_output' });
    }
}
exports.LMStudioClient = LMStudioClient;
//# sourceMappingURL=LMStudioClient.js.map