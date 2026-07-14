/** Agent configuration type — mirrors `agent.*` settings from design §200–226. */
export interface ModelProviderConfig {
  baseUrl: string;
}

/** LLM model selection overrides per step-type (design §210). */
export interface ModelSelectionConfig {
  customCoder: string;
}

/** Top-level agent configuration object. */
export interface AgentConfig {
  modelProvider: ModelProviderConfig;
  modelSelection: ModelSelectionConfig;
  maxStepsPerPlan: number;
  contextWindowTokens: number;
  timeoutMs: number;
  artifactStoragePath: string;
}

/** Create a fully populated AgentConfig with design-spec defaults. */
export function createDefaultConfig(): AgentConfig {
  return {
    modelProvider: { baseUrl: 'http://localhost:11434' },
    modelSelection: { customCoder: 'coder-light' },
    maxStepsPerPlan: 20,
    contextWindowTokens: 8_196,
    timeoutMs: 60_000,
    artifactStoragePath: './artifacts',
  };
}

/** Merge partial overrides into a base config (returns new object). */
export function mergeConfig(base: AgentConfig, overrides?: Partial<AgentConfig>): AgentConfig {
  return { ...base, ...(overrides ?? {}), modelProvider: { ...base.modelProvider, ...(overrides?.modelProvider ?? {}) }, modelSelection: { ...base.modelSelection, ...(overrides?.modelSelection ?? {}) } };
}
