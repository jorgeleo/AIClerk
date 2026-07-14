import * as vscode from 'vscode';
import { fetchAvailableModels, DEFAULT_OLLAMA_URL } from './model-utils.js';

export interface SidebarModelInfo { name: string; isActive?: boolean; }
export interface SidebarViewOptions { ollamaBaseUrl?: string; }

/** Extension sidebar showing model info and current step status. */
export class SidebarView implements vscode.WebviewViewProvider {
  private _view: vscode.WebviewView | null = null;
  private _models: SidebarModelInfo[] = [];
  private _options: SidebarViewOptions;

  constructor(options?: SidebarViewOptions) {
    this._options = options ?? {};
  }

  async resolveWebviewView(webviewView: vscode.WebviewView): Promise<void> {
    this._view = webviewView;
    webviewView.webview.options = { enableScripts: true };

    const baseUrl = this._options.ollamaBaseUrl ?? DEFAULT_OLLAMA_URL;
    const names = await fetchAvailableModels(baseUrl);
    // Mark first model as active by default.
    this._models = names.map((name, i) => ({ name, isActive: i === 0 }));

    webviewView.webview.onDidReceiveMessage(async (msg: { type?: string; model?: string }) => {
      if (msg.type !== 'select-model' || !msg.model) return;
      try {
        const settings = vscode.workspace.getConfiguration('agent');
        await settings.update('modelSelection.customCoder', msg.model, true);
        // Re-fetch and re-render with new active model.
        const freshNames = await fetchAvailableModels(baseUrl);
        this._models = freshNames.map((name) => ({ name, isActive: name === msg.model }));
        webviewView.webview.html = this.renderSidebar(this._models);
      } catch (_err) { /* readonly workspace — show warning in status bar */ }
    });

    webviewView.webview.html = this.renderSidebar(this._models);
  }

  /** Refresh the model list by re-fetching from Ollama API. */
  async refreshModels(): Promise<void> {
    const baseUrl = this._options.ollamaBaseUrl ?? DEFAULT_OLLAMA_URL;
    const names = await fetchAvailableModels(baseUrl);
    this._models = names.map((name, i) => ({ name, isActive: i === 0 }));

    if (this._view) { this._view.webview.html = this.renderSidebar(this._models); }
  }

  private renderModelRow(model: SidebarModelInfo): string {
    const checked = model.isActive ? 'checked' : '';
    const badge = model.isActive ? '<span style="color:#4ec9b0">[active]</span> ' : '';
    return `<label><input type="radio" name="model" value="${model.name}" ${checked}>${badge}${model.name}</label>`;
  }

  private renderSidebar(models: SidebarModelInfo[]): string {
    const activeName = models.find(m => m.isActive)?.name ?? 'coder-light';
    return `<!DOCTYPE html>
<html><body style="font-family:var(--vscode-font-family);padding:12px;">
<h3>Models</h3>
<ul>${models.map(m => this.renderModelRow(m)).join('<br/>')}</ul><br/>
<span>Current Step Model: <strong>${activeName}</strong></span><br/><br/>
<a href="#" id="change-model-btn">[Change model]</a>

<script>
  (function() {
    const btn = document.getElementById('change-model-btn');
    if (!btn) return;
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      var selected = document.querySelector('input[name="model"]:checked')?.value;
      if (!selected) return;
      // Send selection to extension host via postMessage.
      const vscode = acquireVsCodeApi && acquireVsCodeApi();
      if (vscode) { vscode.postMessage({ type: 'select-model', model: selected }); }
    });
  })();
</script>
</body></html>`;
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
