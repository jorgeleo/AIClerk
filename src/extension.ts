import * as vscode from 'vscode';
import { AgentOrchestrator } from './orchestrator/AgentOrchestrator';
import { ChatWebView } from './ui/ChatWebView';

let orchestrator: AgentOrchestrator | undefined;
const outputChannel = vscode.window.createOutputChannel('AIClerk', { log: true });

export function activate(context: vscode.ExtensionContext) {
  console.log('AIClerk extension activated');

  const chatView = new ChatWebView();

  context.subscriptions.push(
    vscode.commands.registerCommand('aiclerk.openChatView', () => {
      if (orchestrator) { orchestrator.stop(); orchestrator.dispose(); }
      try {
        orchestrator = new AgentOrchestrator(context, chatView);
      } catch (_err) { /* handled */ }
    }),

    vscode.commands.registerCommand('aiclerk.startPlan', async () => {
      const taskDescription = await vscode.window.showInputBox({
        prompt: 'Describe the task for AIClerk (e.g. "Build a data pipeline with DVC")'
      });
      if (!taskDescription) return;

      try {
        if (!orchestrator) orchestrator = new AgentOrchestrator(context, chatView);
        await orchestrator.startPlan(taskDescription);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        outputChannel.error(`Agent error: ${msg}`);
        vscode.window.showErrorMessage(`AIClerk error: ${msg}`);
      }
    }),

    vscode.commands.registerCommand('aiclerk.stopPlan', () => {
      if (orchestrator) orchestrator.stop();
    })
  );
}

export function deactivate() {
  if (orchestrator) orchestrator.dispose();
  outputChannel.dispose();
}
