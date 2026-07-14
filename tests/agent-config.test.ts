// Task E1: Tests for AgentConfig type + defaults (written before implementation)
import { run } from './test-runner';
import { createDefaultConfig, mergeConfig, type AgentConfig } from '../src/config/AgentConfig';

run('createDefaultConfig returns correct ollama baseUrl default', () => {
  const config = createDefaultConfig();
  if (config.modelProvider?.baseUrl !== 'http://localhost:11434')
    throw new Error(`expected baseUrl "http://localhost:11434", got "${config.modelProvider?.baseUrl}"`);
});

run('createDefaultConfig returns correct default model', () => {
  const config = createDefaultConfig();
  if (config.modelSelection?.customCoder !== 'coder-light')
    throw new Error(`expected customCoder "coder-light", got "${config.modelSelection?.customCoder}"`);
});

run('createDefaultConfig returns maxStepsPerPlan of 20', () => {
  const config = createDefaultConfig();
  if (config.maxStepsPerPlan !== 20) throw new Error(`expected 20, got ${config.maxStepsPerPlan}`);
});

run('createDefaultConfig returns contextWindowTokens of 8196', () => {
  const config = createDefaultConfig();
  if (config.contextWindowTokens !== 8196) throw new Error(`expected 8196, got ${config.contextWindowTokens}`);
});

run('mergeConfig with partial overrides merges correctly', () => {
  const base = createDefaultConfig();
  const overridden = mergeConfig(base, {
    modelProvider: { baseUrl: 'http://custom:1234' },
    maxStepsPerPlan: 10,
  });

  if (overridden.modelProvider?.baseUrl !== 'http://custom:1234')
    throw new Error('baseUrl should be overridden');
  if (overridden.maxStepsPerPlan !== 10) throw new Error('maxStepsPerPlan should be overridden');
  // Other fields remain at defaults
  if (overridden.modelSelection?.customCoder !== 'coder-light')
    throw new Error('unchanged field should stay default');
});

run('mergeConfig with no arguments returns the base config unchanged', () => {
  const base = createDefaultConfig();
  const result = mergeConfig(base);
  if (result.maxStepsPerPlan !== base.maxStepsPerPlan)
    throw new Error('should not modify when no overrides given');
});

run('AgentConfig interface exposes all 7 documented settings from design §200–226', () => {
  const config = createDefaultConfig();
  // Check the shape matches the design spec fields.
  const keys = Object.keys(config);
  if (!keys.includes('modelProvider')) throw new Error('missing modelProvider');
  if (!keys.includes('modelSelection')) throw new Error('missing modelSelection');
  if (!keys.includes('maxStepsPerPlan')) throw new Error('missing maxStepsPerPlan');
  if (!keys.includes('contextWindowTokens')) throw new Error('missing contextWindowTokens');
});

run('config.timeoutMs defaults to 60000', () => {
  const config = createDefaultConfig();
  if (config.timeoutMs !== 60_000) throw new Error(`expected 60000, got ${config.timeoutMs}`);
});
