import { LLMClient, ModelConfig } from './LLMClient';

export function createLMStudioClient(config: ModelConfig): LMStudioClient {
  return new LMStudioClient(config);
}

/** Mock implementation of the LM Studio client (no external deps). */
export class LMStudioClient implements LLMClient {
  private _config: ModelConfig;

  constructor(config: ModelConfig) {
    this._config = config;
  }

  getConfig(): ModelConfig { return this._config; }

  async *generateStream() {
    yield JSON.stringify({ artifact: 'step_output' });
  }
}
