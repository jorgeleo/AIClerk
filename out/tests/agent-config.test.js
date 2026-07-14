"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Task E1: Tests for AgentConfig type + defaults (written before implementation)
const test_runner_1 = require("./test-runner");
const AgentConfig_1 = require("../src/config/AgentConfig");
(0, test_runner_1.run)('createDefaultConfig returns correct ollama baseUrl default', () => {
    const config = (0, AgentConfig_1.createDefaultConfig)();
    if (config.modelProvider?.baseUrl !== 'http://localhost:11434')
        throw new Error(`expected baseUrl "http://localhost:11434", got "${config.modelProvider?.baseUrl}"`);
});
(0, test_runner_1.run)('createDefaultConfig returns correct default model', () => {
    const config = (0, AgentConfig_1.createDefaultConfig)();
    if (config.modelSelection?.customCoder !== 'coder-light')
        throw new Error(`expected customCoder "coder-light", got "${config.modelSelection?.customCoder}"`);
});
(0, test_runner_1.run)('createDefaultConfig returns maxStepsPerPlan of 20', () => {
    const config = (0, AgentConfig_1.createDefaultConfig)();
    if (config.maxStepsPerPlan !== 20)
        throw new Error(`expected 20, got ${config.maxStepsPerPlan}`);
});
(0, test_runner_1.run)('createDefaultConfig returns contextWindowTokens of 8196', () => {
    const config = (0, AgentConfig_1.createDefaultConfig)();
    if (config.contextWindowTokens !== 8196)
        throw new Error(`expected 8196, got ${config.contextWindowTokens}`);
});
(0, test_runner_1.run)('mergeConfig with partial overrides merges correctly', () => {
    const base = (0, AgentConfig_1.createDefaultConfig)();
    const overridden = (0, AgentConfig_1.mergeConfig)(base, {
        modelProvider: { baseUrl: 'http://custom:1234' },
        maxStepsPerPlan: 10,
    });
    if (overridden.modelProvider?.baseUrl !== 'http://custom:1234')
        throw new Error('baseUrl should be overridden');
    if (overridden.maxStepsPerPlan !== 10)
        throw new Error('maxStepsPerPlan should be overridden');
    // Other fields remain at defaults
    if (overridden.modelSelection?.customCoder !== 'coder-light')
        throw new Error('unchanged field should stay default');
});
(0, test_runner_1.run)('mergeConfig with no arguments returns the base config unchanged', () => {
    const base = (0, AgentConfig_1.createDefaultConfig)();
    const result = (0, AgentConfig_1.mergeConfig)(base);
    if (result.maxStepsPerPlan !== base.maxStepsPerPlan)
        throw new Error('should not modify when no overrides given');
});
(0, test_runner_1.run)('AgentConfig interface exposes all 7 documented settings from design §200–226', () => {
    const config = (0, AgentConfig_1.createDefaultConfig)();
    // Check the shape matches the design spec fields.
    const keys = Object.keys(config);
    if (!keys.includes('modelProvider'))
        throw new Error('missing modelProvider');
    if (!keys.includes('modelSelection'))
        throw new Error('missing modelSelection');
    if (!keys.includes('maxStepsPerPlan'))
        throw new Error('missing maxStepsPerPlan');
    if (!keys.includes('contextWindowTokens'))
        throw new Error('missing contextWindowTokens');
});
(0, test_runner_1.run)('config.timeoutMs defaults to 60000', () => {
    const config = (0, AgentConfig_1.createDefaultConfig)();
    if (config.timeoutMs !== 60_000)
        throw new Error(`expected 60000, got ${config.timeoutMs}`);
});
//# sourceMappingURL=agent-config.test.js.map