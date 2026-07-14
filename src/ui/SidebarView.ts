import * as vscode from 'vscode';
import { fetchAvailableModels, DEFAULT_OLLAMA_URL } from './model-utils.js';

export interface SidebarViewOptions {
  ollamaBaseUrl?: string;
}

/** Extension sidebar showing model info and current step status. */
export class SidebarView implements vscode.WebviewViewProvider {
  private _view: vscode.WebviewView | null = null;
  private _models: string[] = [];
  private _options: SidebarViewOptions;

  constructor(options?: SidebarViewOptions) {
    this._options = options ?? {};
  }

  async resolveWebviewView(webviewView: vscode.WebviewView): Promise<void> {
    this._view = webviewView;
    webviewView.webview.options = { enableScripts: true };

    // Fetch available models from Ollama API.
    const baseUrl = this._options.ollamaBaseUrl ?? DEFAULT_OLLAMA_URL;
    this._models = await fetchAvailableModels(baseUrl);

    webviewView.webview.html = this.renderSidebar(this._models);
  }

  /** Refresh the model list by re-fetching from Ollama API. */
  async refreshModels(): Promise<void> {
    const baseUrl = this._options.ollamaBaseUrl ?? DEFAULT_OLLAMA_URL;
    this._models = await fetchAvailableModels(baseUrl);

    // Re-render with updated models.
    if (this._view) {
      this._view.webview.html = this.renderSidebar(this._models);
    }
  }

  private renderSidebar(models: string[]): string {
    return `<!DOCTYPE html>
<html><body style="font-family:var(--vscode-font-family);padding:12px;">
<h3>Models</h3><ul>${models.map(m => `<li>${m}</li>`).join('')}<br/>Current: coder-light (auto)</body></html>`;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createSidebarView(context: vscode.ExtensionContext, options?: SidebarViewOptions): any {
  const sidebar = new SidebarView(options);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('codingAgent.sidebar', sidebar),
  );
  return sidebar;
}
