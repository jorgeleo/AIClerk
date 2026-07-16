"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OllamaClient = void 0;
exports.createOllamaClient = createOllamaClient;
const LLMClient_1 = require("./LLMClient");
function createOllamaClient(config) {
    return new OllamaClient(config);
}
/** Real Ollama client — uses Node's built-in fetch (available in Node >= 18). */
class OllamaClient {
    constructor(config) {
        this._config = config;
    }
    getConfig() { return this._config; }
    /** Build the URL for an Ollama streaming request. */
    buildUrl() {
        const base = this._config.baseUrl.replace(/\/+$/, '');
        return `${base}/api/generate?stream=true`;
    }
    async *generateStream(context, signal) {
        const url = this.buildUrl();
        const prompt = (0, LLMClient_1.contextMessages)(context)
            .map((message) => message.role === 'system' ? `${message.content}\n\n` : message.content)
            .join('');
        const body = JSON.stringify({
            model: this._config.model,
            prompt,
            stream: true,
        });
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
            signal,
        });
        if (!response.ok) {
            throw new Error(`Ollama request failed (${response.status}): ${await response.text()}`);
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                const text = decoder.decode(value);
                for (const line of text.split('\n')) {
                    const trimmed = line.trim();
                    if (!trimmed)
                        continue;
                    try {
                        const parsed = JSON.parse(trimmed);
                        if (parsed.response !== undefined && !parsed.done) {
                            yield parsed.response;
                        }
                        else if (parsed.done) {
                            // Last chunk — may also have a response.
                            if (parsed.response)
                                yield parsed.response;
                        }
                    }
                    catch (_err) { /* skip unparseable lines */ }
                }
            }
        }
        finally {
            reader.releaseLock();
        }
    }
}
exports.OllamaClient = OllamaClient;
//# sourceMappingURL=OllamaClient.js.map