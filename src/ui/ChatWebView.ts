import * as vscode from 'vscode';
import { buildPlanOverviewHTML, buildMessageHTML } from './chat-renderers.js';
import type { ChatMessage } from './chat-renderers.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PlanLike = any; // accept any plan-like object with required fields

/** Webview panel that displays plan progress and agent conversation. */
export class ChatWebView {
  private _view: vscode.WebviewPanel | null = null;
  private _messages: ChatMessage[] = [];

  /** Show a step result message (appends to history). */
  show(message: string, artifactPath?: string | null): void {
    const msg: ChatMessage = { role: 'agent', content: message, artifactPath };
    this._messages.push(msg);
    this.render();
  }

  /** Show a user message (appends to history). */
  showUserMessage(message: string): void {
    const msg: ChatMessage = { role: 'user', content: message };
    this._messages.push(msg);
    this.render();
  }

  /** Render the plan overview with progress bar. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  showPlanOverview(plan: any): void {
    if (!this._view) {
      this._view = vscode.window.createWebviewPanel(
        'aiclerk.chat', 'AIClerk Chat', vscode.ViewColumn.One, { enableScripts: true },
      );
      this._view.onDidDispose(() => { this._view = null; });
    }

    // Build plan-like object from whatever fields the plan has.
    const totalSteps = (plan.steps || []).length;
    const completedSteps = (plan.steps || []).filter((s: any) => s.status === 'done' || s.status === 'completed').length;

    const html = buildPlanOverviewHTML({
      status: plan.status,
      totalSteps,
      completedSteps,
      steps: plan.steps ?? [],
    });

    this._view.webview.html = html;
  }

  private render(): void {
    if (!this._view) {
      // First message — create panel.
      this._view = vscode.window.createWebviewPanel(
        'aiclerk.chat', 'AIClerk Chat', vscode.ViewColumn.One, { enableScripts: true },
      );
      this._view.onDidDispose(() => { this._view = null; });
    }

    let body = '<h2>AIClerk</h2>';
    for (const msg of this._messages) {
      body += buildMessageHTML(msg);
    }

    const html = `<!DOCTYPE html><html><body style="font-family:var(--vscode-font-family);padding:16px;">${body}</body></html>`;
    this._view.webview.html = html;
    this._view.reveal();
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createChatView(_context: vscode.ExtensionContext): ChatWebView {
  return new ChatWebView();
}
