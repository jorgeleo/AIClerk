import * as vscode from 'vscode';

/** Webview panel that displays plan progress and agent conversation. */
export class ChatWebView {
  private _view: vscode.WebviewPanel | null = null;

  show(message: string, artifactPath?: string | null): void {
    if (!this._view) {
      this._view = vscode.window.createWebviewPanel(
        'aiclerk.chat', 'AIClerk Chat', vscode.ViewColumn.One, { enableScripts: true },
      );
      this._view.onDidDispose(() => { this._view = null; });
    }

    let body = `<h2>AIClerk</h2><p>${this.escapeHtml(message)}</p>`;
    if (artifactPath) body += `<div style="background:#eee;padding:8px;border-radius:4px;">Artifact: ${this.escapeHtml(artifactPath)}</div>`;
    this._view.webview.html = `<!DOCTYPE html><html><body style="font-family:var(--vscode-font-family);padding:16px;">${body}</body></html>`;
    this._view.reveal();
  }

  private escapeHtml(s: string): string { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createChatView(_context: vscode.ExtensionContext): ChatWebView {
  return new ChatWebView();
}
