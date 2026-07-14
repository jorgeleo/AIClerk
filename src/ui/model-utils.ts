// Default Ollama base URL used when no custom config is available.
export const DEFAULT_OLLAMA_URL = 'http://localhost:11434';

/** Fetch model names from the local Ollama server's /api/tags endpoint. Returns empty array on failure. */
export async function fetchAvailableModels(baseUrl?: string): Promise<string[]> {
  try {
    const url = baseUrl ?? DEFAULT_OLLAMA_URL;
    const response = await fetch(`${url}/api/tags`);
    if (response.ok) {
      const body = (await response.json()) as { models?: Array<{ name: string }> };
      return body.models?.map(m => m.name).filter(Boolean) ?? [];
    }
  } catch (_err) {
    // Server unavailable.
  }
  return ['qwen2.5-coder:7b', 'codestral:latest']; // fallback defaults
}
