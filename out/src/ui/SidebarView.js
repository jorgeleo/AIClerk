"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.SidebarView = void 0;
exports.createSidebarView = createSidebarView;
const vscode = __importStar(require("vscode"));
const model_utils_js_1 = require("./model-utils.js");
/** Extension sidebar showing model info and current step status. */
class SidebarView {
    constructor(options) {
        this._view = null;
        this._models = [];
        this._options = options ?? {};
    }
    async resolveWebviewView(webviewView) {
        this._view = webviewView;
        webviewView.webview.options = { enableScripts: true };
        // Fetch available models from Ollama API.
        const baseUrl = this._options.ollamaBaseUrl ?? model_utils_js_1.DEFAULT_OLLAMA_URL;
        this._models = await (0, model_utils_js_1.fetchAvailableModels)(baseUrl);
        webviewView.webview.html = this.renderSidebar(this._models);
    }
    /** Refresh the model list by re-fetching from Ollama API. */
    async refreshModels() {
        const baseUrl = this._options.ollamaBaseUrl ?? model_utils_js_1.DEFAULT_OLLAMA_URL;
        this._models = await (0, model_utils_js_1.fetchAvailableModels)(baseUrl);
        // Re-render with updated models.
        if (this._view) {
            this._view.webview.html = this.renderSidebar(this._models);
        }
    }
    renderSidebar(models) {
        return `<!DOCTYPE html>
<html><body style="font-family:var(--vscode-font-family);padding:12px;">
<h3>Models</h3><ul>${models.map(m => `<li>${m}</li>`).join('')}<br/>Current: coder-light (auto)</body></html>`;
    }
}
exports.SidebarView = SidebarView;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createSidebarView(context, options) {
    const sidebar = new SidebarView(options);
    context.subscriptions.push(vscode.window.registerWebviewViewProvider('codingAgent.sidebar', sidebar));
    return sidebar;
}
//# sourceMappingURL=SidebarView.js.map