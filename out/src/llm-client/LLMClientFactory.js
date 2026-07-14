"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLLMClient = createLLMClient;
const OllamaClient_1 = require("./OllamaClient");
const LMStudioClient_1 = require("./LMStudioClient");
/** Create an LLM client based on the provider configured in config. */
function createLLMClient(config) {
    switch (config.provider) {
        case 'ollama': return (0, OllamaClient_1.createOllamaClient)(config);
        case 'lm-studio': return (0, LMStudioClient_1.createLMStudioClient)(config);
        default: throw new Error(`Unknown provider: ${config.provider}`);
    }
}
//# sourceMappingURL=LLMClientFactory.js.map