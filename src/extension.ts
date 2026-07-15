import * as vscode from 'vscode';
import { AgentOrchestrator } from './orchestrator/AgentOrchestrator';
import { ChatWebView } from './ui/ChatWebView';
import { InlineCompletionProvider } from './ui/InlineCompletionProvider';
import { readAgentConfig } from './settings/SettingsReader';
import type { AgentConfig } from './config/AgentConfig';

let orchestrator: AgentOrchestrator | undefined;
const outputChannel = vscode.window.createOutputChannel('AIClerk', { log: true });
let config: AgentConfig = readAgentConfig();

function createOrchestrator(context: vscode.ExtensionContext): AgentOrchestrator | undefined {
  try {
    const smDir = vscode.workspace.rootPath ?? '.';
    return new AgentOrchestrator(
      context,
      new ChatWebView(),
      undefined, // MockStateManager — not used in production.
      undefined,
      config,
      smDir as any,
    );
  } catch (_err) {
    console.error('[AIClerk] Failed to create orchestrator:', _err);
    return undefined;
  }
}

export function activate(context: vscode.ExtensionContext) {
  console.log('AIClerk extension activated');

  // Register inline completion provider (G1).
  const inlineProvider = new InlineCompletionProvider(config.modelProvider.baseUrl);
  context.subscriptions.push(
    vscode.languages.registerInlineCompletionItemProvider('*', inlineProvider),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('aiclerk.openChatView', () => {
      if (orchestrator) { orchestrator.stop(); orchestrator.dispose(); }
      orchestrator = createOrchestrator(context);
    }),

    vscode.commands.registerCommand('aiclerk.startPlan', async () => {
      const taskDescription = await vscode.window.showInputBox({
        prompt: 'Describe the task for AIClerk (e.g. "Build a data pipeline with DVC")'
      });
      if (!taskDescription) return;

      try {
        orchestrator = createOrchestrator(context);
        if (!orchestrator) throw new Error('Failed to initialize AIClerk');
        await orchestrator.startPlan(taskDescription);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        outputChannel.error(`Agent error: ${msg}`);
        vscode.window.showErrorMessage(`AIClerk error: ${msg}`);
      }
    }),

    vscode.commands.registerCommand('aiclerk.stopPlan', () => {
      if (orchestrator) orchestrator.stop();
    }),

    vscode.commands.registerCommand('aiclerk.showSidebar', () => {
      vscode.window.showInformationMessage(
        'AIClerk sidebar is registered. Open it from the sidebar menu (three dots) → Show Sidebar.',
      );
    })
  );
}

export function deactivate() {
  if (orchestrator) orchestrator.dispose();
  outputChannel.dispose();
}
