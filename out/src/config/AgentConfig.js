"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDefaultConfig = createDefaultConfig;
exports.mergeConfig = mergeConfig;
/** Create a fully populated AgentConfig with design-spec defaults. */
function createDefaultConfig() {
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
function mergeConfig(base, overrides) {
    return { ...base, ...(overrides ?? {}), modelProvider: { ...base.modelProvider, ...(overrides?.modelProvider ?? {}) }, modelSelection: { ...base.modelSelection, ...(overrides?.modelSelection ?? {}) } };
}
//# sourceMappingURL=AgentConfig.js.map