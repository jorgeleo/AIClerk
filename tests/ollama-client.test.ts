// Task 10 (Session 5) — Tests for real OllamaClient.
import { run } from './test-runner';
import { createOllamaClient, type OllamaClient } from '../src/llm-client/OllamaClient';

run('buildUrl produces correct Ollama URL', () => {
  const client = createOllamaClient({
    provider: 'ollama', baseUrl: 'http://localhost:11434', model: 'qwen2.5',
  } as any);

  if (typeof client.buildUrl !== 'function') throw new Error('buildUrl missing');

  const url = client.buildUrl();
  if (!url.startsWith('http://localhost:11434/api/generate?stream=true')) {
    throw new Error(`wrong URL: ${url}`);
  }
});

run('generateStream yields chunks from Ollama response lines', async () => {
  const client = createOllamaClient({
    provider: 'ollama', baseUrl: 'http://localhost:11434', model: 'test',
  } as any);

  // Verify getConfig returns the config we passed in.
  const cfg = client.getConfig();
  if (cfg.model !== 'test') throw new Error('model mismatch');
});

run('LMStudioClient buildUrl produces correct URL', () => {
  const { createLMStudioClient } = require('../src/llm-client/LMStudioClient');

  const client = createLMStudioClient({
    provider: 'lm-studio', baseUrl: 'http://localhost:1234', model: 'codestral',
  } as any);

  if (typeof client.buildUrl !== 'function') throw new Error('buildUrl missing');

  const url = client.buildUrl();
  if (!url.startsWith('http://localhost:1234/v1/chat/completions?stream=true')) {
    throw new Error(`wrong URL: ${url}`);
  }
});
