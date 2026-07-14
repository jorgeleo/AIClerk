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
exports.ChatWebView = void 0;
exports.createChatView = createChatView;
const vscode = __importStar(require("vscode"));
const chat_renderers_js_1 = require("./chat-renderers.js");
/** Webview panel that displays plan progress and agent conversation. */
class ChatWebView {
    constructor() {
        this._view = null;
        this._messages = [];
    }
    /** Show a step result message (appends to history). */
    show(message, artifactPath) {
        const msg = { role: 'agent', content: message, artifactPath };
        this._messages.push(msg);
        this.render();
    }
    /** Show a user message (appends to history). */
    showUserMessage(message) {
        const msg = { role: 'user', content: message };
        this._messages.push(msg);
        this.render();
    }
    /** Render the plan overview with progress bar. */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    showPlanOverview(plan) {
        if (!this._view) {
            this._view = vscode.window.createWebviewPanel('aiclerk.chat', 'AIClerk Chat', vscode.ViewColumn.One, { enableScripts: true });
            this._view.onDidDispose(() => { this._view = null; });
        }
        // Build plan-like object from whatever fields the plan has.
        const totalSteps = (plan.steps || []).length;
        const completedSteps = (plan.steps || []).filter((s) => s.status === 'done' || s.status === 'completed').length;
        const html = (0, chat_renderers_js_1.buildPlanOverviewHTML)({
            status: plan.status,
            totalSteps,
            completedSteps,
            steps: plan.steps ?? [],
        });
        this._view.webview.html = html;
    }
    render() {
        if (!this._view) {
            // First message — create panel.
            this._view = vscode.window.createWebviewPanel('aiclerk.chat', 'AIClerk Chat', vscode.ViewColumn.One, { enableScripts: true });
            this._view.onDidDispose(() => { this._view = null; });
        }
        let body = '<h2>AIClerk</h2>';
        for (const msg of this._messages) {
            body += (0, chat_renderers_js_1.buildMessageHTML)(msg);
        }
        const html = `<!DOCTYPE html><html><body style="font-family:var(--vscode-font-family);padding:16px;">${body}</body></html>`;
        this._view.webview.html = html;
        this._view.reveal();
    }
}
exports.ChatWebView = ChatWebView;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createChatView(_context) {
    return new ChatWebView();
}
//# sourceMappingURL=ChatWebView.js.map