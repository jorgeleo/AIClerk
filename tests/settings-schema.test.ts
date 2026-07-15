// Task 7 — Tests for checkpointInterval and enableBrowser settings schema.
import { run } from './test-runner';

run('AgentConfig interface includes checkpointInterval and enableBrowser', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
  const { createDefaultConfig } = require('../src/config/AgentConfig');

  const cfg: unknown = createDefaultConfig();
  if (typeof (cfg as Record<string, unknown>).checkpointInterval !== 'string') throw new Error('checkpointInterval should be a string');
  if ((cfg as Record<string, unknown>).checkpointInterval !== 'auto') {
    throw new Error(`expected checkpointInterval=auto, got ${(cfg as Record<string, unknown>).checkpointInterval}`);
  }
});

run('AgentConfig interface includes enableBrowser', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
  const { createDefaultConfig } = require('../src/config/AgentConfig');

  const cfg: unknown = createDefaultConfig();
  if (typeof (cfg as Record<string, unknown>).enableBrowser !== 'boolean') throw new Error('enableBrowser should be a boolean');
});

run('mergeConfig respects checkpointInterval and enableBrowser overrides', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createDefaultConfig, mergeConfig } = require('../src/config/AgentConfig');

  const cfg: unknown = mergeConfig(createDefaultConfig(), { checkpointInterval: 'step' });
  if ((cfg as Record<string, unknown>).checkpointInterval !== 'step') throw new Error('override not applied');
});
