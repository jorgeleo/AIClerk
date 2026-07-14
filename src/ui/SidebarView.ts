import * as vscode from 'vscode';

/** Extension sidebar showing model info and current step status. */
export class SidebarView implements vscode.WebviewViewProvider {
  private _view: vscode.WebviewView | null = null;

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this._view = webviewView;
    webviewView.webview.options = { enableScripts: true };

    const models = ['qwen2.5-coder:7b', 'codestral:latest', 'llama-3.1:8b'];
    webviewView.webview.html = this.renderSidebar(models);
  }

  private renderSidebar(models: string[]): string {
    return `<!DOCTYPE html>
<html><body style="font-family:var(--vscode-font-family);padding:12px;">
<h3>Models</h3><ul>${models.map(m => `<li>${m}</li>`).join('')}<br/>Current: coder-light (auto)</body></html>`;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createSidebarView(context: vscode.ExtensionContext): any {
  const sidebar = new SidebarView();
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('codingAgent.sidebar', sidebar),
  );
  return sidebar;
}
