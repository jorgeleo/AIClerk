import { LLMClient, ModelConfig } from './LLMClient';

export function createLMStudioClient(config: ModelConfig): LMStudioClient {
  return new LMStudioClient(config);
}

/** Real LM Studio client — OpenAI-compatible API (Node >= 18). */
export class LMStudioClient implements LLMClient {
  private _config: ModelConfig;

  constructor(config: ModelConfig) {
    this._config = config;
  }

  getConfig(): ModelConfig { return this._config; }

  buildUrl(): string {
    const base = this._config.baseUrl.replace(/\/+$/, '');
    return `${base}/v1/chat/completions?stream=true`;
  }

  async *generateStream(context: any): AsyncIterable<string> {
    const url = this.buildUrl();

    // Convert context messages to OpenAI format.
    let messages = [];
    if (context && Array.isArray(context.messages)) {
      messages = context.messages.map((m: any) => ({ role: m.role, content: m.content }));
    } else if (context && typeof context === 'string') {
      messages = [{ role: 'user', content: context }];
    }

    const body = JSON.stringify({
      model: this._config.model,
      messages,
      stream: true,
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

    if (!response.ok) {
      throw new Error(`LM Studio request failed (${response.status}): ${await response.text()}`);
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
          if (!trimmed || !trimmed.startsWith('data: ')) continue;

          // SSE lines start with "data: ". Skip "[DONE]" marker.
          const dataStr = trimmed.slice(6);
          if (dataStr === '[DONE]') break;

          try {
            const parsed = JSON.parse(dataStr);
            // OpenAI-style streaming response.
            const delta = parsed?.choices?.[0]?.delta;
            if (delta && typeof delta.content === 'string' && delta.content) {
              yield delta.content;
            }
          } catch (_err) { /* skip unparseable SSE lines */ }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
