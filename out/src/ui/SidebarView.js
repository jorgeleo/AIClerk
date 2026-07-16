"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SidebarView = void 0;
exports.createSidebarView = createSidebarView;
const model_utils_js_1 = require("./model-utils.js");
function getVscodeApi() {
    try {
        return require('vscode');
    }
    catch (_error) {
        throw new Error('vscode.window is unavailable outside the extension host');
    }
}
/** Extension sidebar showing model info and current step status. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
class SidebarView {
    constructor(options, orchestrator) {
        this._view = null;
        this._models = [];
        this._options = options ?? {};
        this._orchestrator = orchestrator;
    }
    async resolveWebviewView(webviewView) {
        const vscodeApi = getVscodeApi();
        this._view = webviewView;
        webviewView.webview.options = { enableScripts: true };
        const baseUrl = this._options.ollamaBaseUrl ?? model_utils_js_1.DEFAULT_OLLAMA_URL;
        const names = await (0, model_utils_js_1.fetchAvailableModels)(baseUrl);
        // Mark first model as active by default.
        this._models = names.map((name, i) => ({ name, isActive: i === 0 }));
        webviewView.webview.onDidReceiveMessage(async (msg) => {
            if (msg.type === 'select-model' && msg.model) {
                try {
                    const settings = vscodeApi.workspace.getConfiguration('agent');
                    await settings.update('modelSelection.customCoder', msg.model, true);
                    // Re-fetch and re-render with new active model.
                    const freshNames = await (0, model_utils_js_1.fetchAvailableModels)(baseUrl);
                    this._models = freshNames.map((name) => ({ name, isActive: name === msg.model }));
                    webviewView.webview.html = this.renderSidebar(this._models);
                }
                catch (_err) { /* readonly workspace — show warning in status bar */ }
            }
            else if (msg.type === 'regenerate') {
                // Task 12: Regenerate plan button handler.
                try {
                    const result = await this._orchestrator?.regenerateCurrentPlan();
                    if (result) {
                        webviewView.webview.html = this.renderSidebar(this._models);
                    }
                    else {
                        vscodeApi.window.showWarningMessage('Regeneration failed — no executing plan.');
                    }
                }
                catch (_err) {
                    vscodeApi.window.showErrorMessage('Regeneration error.');
                }
            }
        });
        webviewView.webview.html = this.renderSidebar(this._models);
    }
    /** Refresh the model list by re-fetching from Ollama API. */
    async refreshModels() {
        const baseUrl = this._options.ollamaBaseUrl ?? model_utils_js_1.DEFAULT_OLLAMA_URL;
        const names = await (0, model_utils_js_1.fetchAvailableModels)(baseUrl);
        this._models = names.map((name, i) => ({ name, isActive: i === 0 }));
        if (this._view) {
            this._view.webview.html = this.renderSidebar(this._models);
        }
    }
    renderModelRow(model) {
        const checked = model.isActive ? 'checked' : '';
        const badge = model.isActive ? '<span style="color:#4ec9b0">[active]</span> ' : '';
        return `<label><input type="radio" name="model" value="${model.name}" ${checked}>${badge}${model.name}</label>`;
    }
    renderSidebar(models) {
        const activeName = models.find(m => m.isActive)?.name ?? 'coder-light';
        return `<!DOCTYPE html>
<html><body style="font-family:var(--vscode-font-family);padding:12px;">
<h3>Models</h3>
<ul>${models.map(m => this.renderModelRow(m)).join('<br/>')}</ul><br/>
<span>Current Step Model: <strong>${activeName}</strong></span><br/><br/>
<a href="#" id="change-model-btn">[Change model]</a>
<br/>
<a href="#" id="regenerate-plan-btn" style="color:#ff9f43;">[Regenerate plan]</a>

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

    var regenBtn = document.getElementById('regenerate-plan-btn');
    if (!regenBtn) return;
    regenBtn.addEventListener('click', function(e) {
      e.preventDefault();
      const vscode = acquireVsCodeApi && acquireVsCodeApi();
      if (vscode) { vscode.postMessage({ type: 'regenerate' }); }
    });
  })();
</script>
</body></html>`;
    }
}
exports.SidebarView = SidebarView;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createSidebarView(context, options, orchestrator) {
    const vscodeApi = getVscodeApi();
    const sidebar = new SidebarView(options, orchestrator);
    context.subscriptions.push(vscodeApi.window.registerWebviewViewProvider('codingAgent.sidebar', sidebar));
    return sidebar;
}
//# sourceMappingURL=SidebarView.js.map