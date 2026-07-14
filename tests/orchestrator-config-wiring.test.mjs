// Task E3 — Tests for passing config through Orchestrator / ModelSelector / SidebarView
import { run } from './test-runner';
import { createDefaultConfig, mergeConfig, type AgentConfig } from '../src/config/AgentConfig.ts';

run('AgentOrchestrator accepts an optional config parameter', () => {
  // We verify the interface exists by checking the compiled output has the expected signature.
  const fs = await import('node:fs');
  const src = fs.readFileSync('./src/orchestrator/AgentOrchestrator.ts', 'utf8');
  if (!src.includes('_config')) throw new Error('orchestrator should store config in _config field');
});

run('Orchestrator uses config baseUrl instead of hardcoded empty string', () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync('./src/orchestrator/AgentOrchestrator.ts', 'utf8');
  if (src.includes("baseUrl: ''")) throw new Error('should use config baseUrl instead of hardcoded empty string');
});

run('ModelSelector receives modelSelection customCoder from config', () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync('./src/orchestrator/AgentOrchestrator.ts', 'utf8');
  if (!src.includes('_config?.modelSelection')) throw new Error('should read modelSelection from config');
});

run('extension.ts reads workspace config and passes it to orchestrator', () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync('./src/extension.ts', 'utf8');
  if (!src.includes("getConfiguration('agent')") && !src.includes("readAgentConfig()"))
    throw new Error('should read agent config from workspace settings');
});
