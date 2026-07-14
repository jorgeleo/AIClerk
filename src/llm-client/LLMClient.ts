export interface ModelConfig {
  provider: 'ollama' | 'lm-studio';
  baseUrl: string;
  model: string;
}

export interface LLMClient {
  generateStream(context: Context): AsyncIterable<string>;
  getConfig(): ModelConfig;
}

export type Message = { role: string; content: string };
export interface Context { messages: Message[] }
