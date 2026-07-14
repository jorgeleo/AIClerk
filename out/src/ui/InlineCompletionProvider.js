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
/** Lightweight inline completion provider using a fast model for suggestions. */
class InlineCompletionProvider {
    async provideInlineCompletionItems(document, position, _context) {
        const contextStr = (0, inline_context_js_1.buildInlineContext)(document.lineCount, (idx) => document.lineAt(idx).text, document.uri.toString(true), position.line);
        // In a real implementation this would send the current context to getFastModel().
        // For now return a placeholder suggestion.
        const suggestionText = `// Auto-suggestion for ${document.uri.toString(true)}`;
        const suggestion = new vscode.InlineCompletionItem(suggestionText, new vscode.Range(position, position));
        return new vscode.InlineCompletionList([suggestion]);
    }
    handleAccepted(_item) { }
}
exports.InlineCompletionProvider = InlineCompletionProvider;
//# sourceMappingURL=InlineCompletionProvider.js.map