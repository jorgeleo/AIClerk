import * as vscode from 'vscode';
import { buildInlineContext } from './inline-context.js';

/** Lightweight inline completion provider using a fast model for suggestions. */
export class InlineCompletionProvider implements vscode.InlineCompletionItemProvider {
  async provideInlineCompletionItems(
    document: vscode.TextDocument, position: vscode.Position, _context: vscode.InlineCompletionContext,
  ): Promise<vscode.InlineCompletionList | null> {
    const contextStr = buildInlineContext(
      document.lineCount,
      (idx) => document.lineAt(idx).text,
      document.uri.toString(true),
      position.line,
    );

    // In a real implementation this would send the current context to getFastModel().
    // For now return a placeholder suggestion.
    const suggestionText = `// Auto-suggestion for ${document.uri.toString(true)}`;
    const suggestion = new vscode.InlineCompletionItem(
      suggestionText, new vscode.Range(position, position),
    );
    return new vscode.InlineCompletionList([suggestion]);
  }

  handleAccepted(_item: vscode.InlineCompletionItem): void {}
}
