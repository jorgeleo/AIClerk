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
exports.InlineCompletionProvider = void 0;
const vscode = __importStar(require("vscode"));
const inline_context_js_1 = require("./inline-context.js");
const LLMClientFactory_1 = require("../llm-client/LLMClientFactory");
/** Lightweight inline completion provider using a fast model for suggestions. */
class InlineCompletionProvider {
    constructor(baseUrl, fastModel) {
        this._baseUrl = baseUrl ?? 'http://localhost:11434';
        this._fastModel = fastModel ?? 'inline-fast';
    }
    async provideInlineCompletionItems(document, position, _context) {
        const contextStr = (0, inline_context_js_1.buildInlineContext)(document.lineCount, (idx) => document.lineAt(idx).text, document.uri.toString(true), position.line);
        try {
            // Call the fast model LLM to generate a suggestion from the inline context.
            const suggestionText = await this._callFastModel(contextStr);
            const trimmed = suggestionText.trim().slice(0, 200);
            const suggestion = new vscode.InlineCompletionItem(trimmed, new vscode.Range(position, position));
            return new vscode.InlineCompletionList([suggestion]);
        }
        catch (_err) {
            // LLM threw or timed out — fall back gracefully with empty list.
            console.warn('Inline completion LLM call failed, returning empty suggestions.');
            return new vscode.InlineCompletionList([]);
        }
    }
    /** Call the fast model to generate a suggestion from inline context. */
    async _callFastModel(contextStr) {
        const client = (0, LLMClientFactory_1.createLLMClient)({ provider: 'ollama', baseUrl: this._baseUrl, model: this._fastModel });
        let responseText = '';
        for await (const chunk of client.generateStream({ messages: [{ role: 'user', content: contextStr }] })) {
            responseText += chunk;
        }
        // Try to parse JSON and extract "suggestion" field.
        try {
            const parsed = JSON.parse(responseText);
            if (parsed && typeof parsed.suggestion === 'string')
                return parsed.suggestion;
        }
        catch (_parseErr) { /* not valid JSON — use raw text */ }
        // Return raw text trimmed to 200 chars max.
        return responseText.slice(0, 200);
    }
    handleAccepted(_item) { }
}
exports.InlineCompletionProvider = InlineCompletionProvider;
//# sourceMappingURL=InlineCompletionProvider.js.map