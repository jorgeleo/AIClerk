export interface ModelConfig {
  provider: 'ollama' | 'lm-studio';
  baseUrl: string;
  model: string;
}

export interface LLMClient {
  generateStream(context: ContextInput, signal?: AbortSignal): AsyncIterable<string>;
  getConfig(): ModelConfig;
}

export type Message = { role: string; content: string };
export interface Context { messages: Message[] }
export type ContextInput = Context | Array<Message | string> | string;

export function contextMessages(context: unknown): Message[] {
  if (typeof context === 'string') return [{ role: 'user', content: context }];
  const values = Array.isArray(context)
    ? context
    : (context as Context | undefined)?.messages;
  if (!Array.isArray(values)) return [];
  return values.flatMap((value) => {
    if (typeof value === 'string') return [{ role: 'user', content: value }];
    if (typeof value?.role !== 'string' || typeof value?.content !== 'string') return [];
    return [{ role: value.role, content: value.content }];
  });
}
