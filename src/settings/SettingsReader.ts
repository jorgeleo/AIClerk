// Read agent configuration from VS Code workspace settings, falling back to defaults.
import * as vscode from 'vscode';
import { createDefaultConfig, mergeConfig, type AgentConfig } from '../config/AgentConfig';

/** Read agent.* settings from the current workspace and merge with defaults. */
export function readAgentConfig(): AgentConfig {
  const defaults = createDefaultConfig();
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const section: any = vscode.workspace.getConfiguration('agent');

    return mergeConfig(defaults, {
      modelProvider: { baseUrl: section?.get('modelProvider.baseUrl') ?? defaults.modelProvider.baseUrl },
      modelSelection: {
        customCoder: section?.get('modelSelection.customCoder') ?? defaults.modelSelection.customCoder,
        customPlanner: section?.get('modelSelection.customModels.planner'),
        customInline: section?.get('modelSelection.customModels.inline'),
      },
      maxStepsPerPlan: typeof section?.get('maxStepsPerPlan') === 'number' ? Number(section.get('maxStepsPerPlan')) : defaults.maxStepsPerPlan,
      contextWindowTokens: typeof section?.get('contextWindowTokens') === 'number' ? Number(section.get('contextWindowTokens')) : defaults.contextWindowTokens,
      timeoutMs: typeof section?.get('timeoutMs') === 'number' ? Number(section.get('timeoutMs')) : defaults.timeoutMs,
      checkpointInterval: (section?.get('checkpointInterval') as string) ?? defaults.checkpointInterval,
      enableBrowser: !!section?.get('enableBrowser'),
      enableHashline: !!section?.get('enableHashline'),
    });
  } catch (_err) {
    // Settings unavailable (e.g. during dev/test outside VS Code). Return safe defaults.
    return defaults;
  }
}
