import { LLMClient, ModelConfig } from './LLMClient';

export function createOllamaClient(config: ModelConfig): OllamaClient {
  return new OllamaClient(config);
}

/** Mock implementation of the Ollama client (no external deps). */
export class OllamaClient implements LLMClient {
  private _config: ModelConfig;

  constructor(config: ModelConfig) {
    this._config = config;
  }

  getConfig(): ModelConfig { return this._config; }

  async *generateStream() {
    // Mock stream — returns a deterministic sequence so tests pass.
    yield JSON.stringify({ artifact: 'step_output' });
  }
}
