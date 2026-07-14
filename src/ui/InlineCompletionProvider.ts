import * as vscode from 'vscode';

/** Lightweight inline completion provider using a fast model for suggestions. */
export class InlineCompletionProvider implements vscode.InlineCompletionItemProvider {
  async provideInlineCompletionItems(
    _document: vscode.TextDocument, position: vscode.Position, _context: vscode.InlineCompletionContext,
  ): Promise<vscode.InlineCompletionList | null> {
    // In a real implementation this would send the current context to getFastModel().
    const suggestion = new vscode.InlineCompletionItem(
      '// TODO: generate from model', new vscode.Range(position, position),
    );
    return new vscode.InlineCompletionList([suggestion]);
  }

  handleAccepted(_item: vscode.InlineCompletionItem): void {}
}
