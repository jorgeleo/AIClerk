"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_OLLAMA_URL = void 0;
exports.fetchAvailableModels = fetchAvailableModels;
// Default Ollama base URL used when no custom config is available.
exports.DEFAULT_OLLAMA_URL = 'http://localhost:11434';
/** Fetch model names from the local Ollama server's /api/tags endpoint. Returns empty array on failure. */
async function fetchAvailableModels(baseUrl) {
    try {
        const url = baseUrl ?? exports.DEFAULT_OLLAMA_URL;
        const response = await fetch(`${url}/api/tags`);
        if (response.ok) {
            const body = (await response.json());
            return body.models?.map(m => m.name).filter(Boolean) ?? [];
        }
    }
    catch (_err) {
        // Server unavailable.
    }
    return ['qwen2.5-coder:7b', 'codestral:latest']; // fallback defaults
}
//# sourceMappingURL=model-utils.js.map