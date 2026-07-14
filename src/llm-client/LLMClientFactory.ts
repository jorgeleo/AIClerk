import { createOllamaClient } from './OllamaClient';
import { createLMStudioClient } from './LMStudioClient';
import type { ModelConfig, LLMClient } from './LLMClient';

/** Create an LLM client based on the provider configured in config. */
export function createLLMClient(config: ModelConfig): LLMClient {
  switch (config.provider) {
    case 'ollama': return createOllamaClient(config);
    case 'lm-studio': return createLMStudioClient(config);
    default: throw new Error(`Unknown provider: ${config.provider}`);
  }
}
