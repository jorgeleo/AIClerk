/** Agent configuration type — mirrors `agent.*` settings from design §200–226. */
export interface ModelProviderConfig {
  baseUrl: string;
}

/** LLM model selection overrides per step-type (design §210). */
export interface ModelSelectionConfig {
  customPlanner?: string | null;
  customCoder?: string | null;
  customInline?: string | null;
}

/** Top-level agent configuration object. */
export interface AgentConfig {
  modelProvider: ModelProviderConfig;
  modelSelection: ModelSelectionConfig;
  maxStepsPerPlan: number;
  contextWindowTokens: number;
  timeoutMs: number;
  artifactStoragePath: string;
  checkpointInterval: string;
  enableBrowser: boolean;
  enableHashline: boolean;
}

/** Create a fully populated AgentConfig with design-spec defaults. */
export function createDefaultConfig(): AgentConfig {
  return {
    modelProvider: { baseUrl: 'http://localhost:11434' },
    modelSelection: {},
    maxStepsPerPlan: 20,
    contextWindowTokens: 8_196,
    timeoutMs: 60_000,
    artifactStoragePath: './artifacts',
    checkpointInterval: 'auto',
    enableBrowser: false,
    enableHashline: false,
  };
}

/** Merge partial overrides into a base config (returns new object). */
export function mergeConfig(base: AgentConfig, overrides?: Partial<AgentConfig>): AgentConfig {
  return { ...base, ...(overrides ?? {}), modelProvider: { ...base.modelProvider, ...(overrides?.modelProvider ?? {}) }, modelSelection: { ...base.modelSelection, ...(overrides?.modelSelection ?? {}) } };
}
