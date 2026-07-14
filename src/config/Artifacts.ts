import * as fs from 'node:fs';
import { type AgentConfig } from './AgentConfig';

/** Get the artifacts directory path from config, or default to './artifacts'. */
export function getArtifactDir(config?: AgentConfig): string | undefined {
  return config?.artifactStoragePath;
}

/** Ensure the artifact storage directory exists (creates recursively if needed). Returns false on failure. */
export async function ensureArtifactsDir(dir: string, config?: AgentConfig): Promise<boolean> {
  const target = dir || getArtifactDir(config) || './artifacts';
  try {
    fs.mkdirSync(target, { recursive: true });
    return true;
  } catch (_err) {
    console.warn(`[AIClerk] Failed to create artifacts directory: ${target}`);
    return false;
  }
}
