"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Session 4 — Tests for LLM Client Abstraction (written before implementation)
const test_runner_1 = require("./test-runner");
(0, test_runner_1.run)('createOllamaClient returns a client with the expected interface', () => {
    const { createOllamaClient } = require('../src/llm-client/OllamaClient');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const config = { provider: 'ollama', baseUrl: 'http://localhost:11434', model: 'qwen2.5' };
    const client = createOllamaClient(config);
    if (typeof client.generateStream !== 'function')
        throw new Error('missing generateStream');
    if (typeof client.getConfig !== 'function')
        throw new Error('missing getConfig');
    const cfg = client.getConfig();
    if (cfg.model !== 'qwen2.5')
        throw new Error('model mismatch');
});
(0, test_runner_1.run)('createLMStudioClient returns a client with the expected interface', () => {
    const { createLMStudioClient } = require('../src/llm-client/LMStudioClient');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const config = { provider: 'lm-studio', baseUrl: 'http://localhost:1234', model: 'codestral' };
    const client = createLMStudioClient(config);
    if (typeof client.generateStream !== 'function')
        throw new Error('missing generateStream');
    if (typeof client.getConfig !== 'function')
        throw new Error('missing getConfig');
});
(0, test_runner_1.run)('LLMClientFactory creates OllamaClient for ollama provider', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { createLLMClient } = require('../src/llm-client/LLMClientFactory');
    const config = { provider: 'ollama', baseUrl: 'http://localhost:11434', model: 'test' };
    const client = createLLMClient(config);
    const cfg = client.getConfig();
    if (cfg.provider !== 'ollama')
        throw new Error('expected ollama');
});
(0, test_runner_1.run)('LLMClientFactory creates LMStudioClient for lm-studio provider', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { createLLMClient } = require('../src/llm-client/LLMClientFactory');
    const config = { provider: 'lm-studio', baseUrl: 'http://localhost:1234', model: 'test' };
    const client = createLLMClient(config);
    const cfg = client.getConfig();
    if (cfg.provider !== 'lm-studio')
        throw new Error('expected lm-studio');
});
//# sourceMappingURL=llm-client.test.js.map