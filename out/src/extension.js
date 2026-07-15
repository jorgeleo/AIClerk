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
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const AgentOrchestrator_1 = require("./orchestrator/AgentOrchestrator");
const ChatWebView_1 = require("./ui/ChatWebView");
const InlineCompletionProvider_1 = require("./ui/InlineCompletionProvider");
const SettingsReader_1 = require("./settings/SettingsReader");
let orchestrator;
const outputChannel = vscode.window.createOutputChannel('AIClerk', { log: true });
let config = (0, SettingsReader_1.readAgentConfig)();
function createOrchestrator(context) {
    try {
        const smDir = vscode.workspace.rootPath ?? '.';
        return new AgentOrchestrator_1.AgentOrchestrator(context, new ChatWebView_1.ChatWebView(), undefined, // MockStateManager — not used in production.
        undefined, config, smDir);
    }
    catch (_err) {
        console.error('[AIClerk] Failed to create orchestrator:', _err);
        return undefined;
    }
}
function activate(context) {
    console.log('AIClerk extension activated');
    // Register inline completion provider (G1).
    const inlineProvider = new InlineCompletionProvider_1.InlineCompletionProvider(config.modelProvider.baseUrl);
    context.subscriptions.push(vscode.languages.registerInlineCompletionItemProvider('*', inlineProvider));
    context.subscriptions.push(vscode.commands.registerCommand('aiclerk.openChatView', () => {
        if (orchestrator) {
            orchestrator.stop();
            orchestrator.dispose();
        }
        orchestrator = createOrchestrator(context);
    }), vscode.commands.registerCommand('aiclerk.startPlan', async () => {
        const taskDescription = await vscode.window.showInputBox({
            prompt: 'Describe the task for AIClerk (e.g. "Build a data pipeline with DVC")'
        });
        if (!taskDescription)
            return;
        try {
            orchestrator = createOrchestrator(context);
            if (!orchestrator)
                throw new Error('Failed to initialize AIClerk');
            await orchestrator.startPlan(taskDescription);
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            outputChannel.error(`Agent error: ${msg}`);
            vscode.window.showErrorMessage(`AIClerk error: ${msg}`);
        }
    }), vscode.commands.registerCommand('aiclerk.stopPlan', () => {
        if (orchestrator)
            orchestrator.stop();
    }), vscode.commands.registerCommand('aiclerk.showSidebar', () => {
        vscode.window.showInformationMessage('AIClerk sidebar is registered. Open it from the sidebar menu (three dots) → Show Sidebar.');
    }));
}
function deactivate() {
    if (orchestrator)
        orchestrator.dispose();
    outputChannel.dispose();
}
//# sourceMappingURL=extension.js.map