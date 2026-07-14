// Session 4 — Tests for LLM Client Abstraction (written before implementation)
import { run } from './test-runner';
import type { ModelConfig, LLMClient } from '../src/llm-client/LLMClient';

run('createOllamaClient returns a client with the expected interface', () => {
  const { createOllamaClient } = require('../src/llm-client/OllamaClient');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const config: ModelConfig = { provider: 'ollama', baseUrl: 'http://localhost:11434', model: 'qwen2.5' };

  const client = createOllamaClient(config);

  if (typeof client.generateStream !== 'function') throw new Error('missing generateStream');
  if (typeof client.getConfig !== 'function') throw new Error('missing getConfig');

  const cfg = client.getConfig();
  if (cfg.model !== 'qwen2.5') throw new Error('model mismatch');
});

run('createLMStudioClient returns a client with the expected interface', () => {
  const { createLMStudioClient } = require('../src/llm-client/LMStudioClient');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const config: ModelConfig = { provider: 'lm-studio', baseUrl: 'http://localhost:1234', model: 'codestral' };

  const client = createLMStudioClient(config);

  if (typeof client.generateStream !== 'function') throw new Error('missing generateStream');
  if (typeof client.getConfig !== 'function') throw new Error('missing getConfig');
});

run('LLMClientFactory creates OllamaClient for ollama provider', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createLLMClient } = require('../src/llm-client/LLMClientFactory');

  const config: ModelConfig = { provider: 'ollama', baseUrl: 'http://localhost:11434', model: 'test' };
  const client = createLLMClient(config);
  const cfg = client.getConfig();

  if (cfg.provider !== 'ollama') throw new Error('expected ollama');
});

run('LLMClientFactory creates LMStudioClient for lm-studio provider', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createLLMClient } = require('../src/llm-client/LLMClientFactory');

  const config: ModelConfig = { provider: 'lm-studio', baseUrl: 'http://localhost:1234', model: 'test' };
  const client = createLLMClient(config);
  const cfg = client.getConfig();

  if (cfg.provider !== 'lm-studio') throw new Error('expected lm-studio');
});
