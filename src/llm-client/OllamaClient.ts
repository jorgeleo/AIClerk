import { contextMessages, LLMClient, ModelConfig } from './LLMClient';

export function createOllamaClient(config: ModelConfig): OllamaClient {
  return new OllamaClient(config);
}

/** Real Ollama client — uses Node's built-in fetch (available in Node >= 18). */
export class OllamaClient implements LLMClient {
  private _config: ModelConfig;

  constructor(config: ModelConfig) {
    this._config = config;
  }

  getConfig(): ModelConfig { return this._config; }

  /** Build the URL for an Ollama streaming request. */
  buildUrl(): string {
    const base = this._config.baseUrl.replace(/\/+$/, '');
    return `${base}/api/generate?stream=true`;
  }

  async *generateStream(context: any, signal?: AbortSignal): AsyncGenerator<string> {
    const url = this.buildUrl();

    const prompt = contextMessages(context)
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

    const reader = (response.body as any).getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        for (const line of text.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.response !== undefined && !parsed.done) {
              yield parsed.response;
            } else if (parsed.done) {
              // Last chunk — may also have a response.
              if (parsed.response) yield parsed.response;
            }
          } catch (_err) { /* skip unparseable lines */ }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
