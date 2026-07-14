"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OllamaClient = void 0;
exports.createOllamaClient = createOllamaClient;
function createOllamaClient(config) {
    return new OllamaClient(config);
}
/** Mock implementation of the Ollama client (no external deps). */
class OllamaClient {
    constructor(config) {
        this._config = config;
    }
    getConfig() { return this._config; }
    async *generateStream() {
        // Mock stream — returns a deterministic sequence so tests pass.
        yield JSON.stringify({ artifact: 'step_output' });
    }
}
exports.OllamaClient = OllamaClient;
//# sourceMappingURL=OllamaClient.js.map