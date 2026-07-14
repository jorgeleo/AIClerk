import * as vscode from 'vscode';
import { buildInlineContext } from './inline-context.js';
import { createLLMClient } from '../llm-client/LLMClientFactory';

/** Lightweight inline completion provider using a fast model for suggestions. */
export class InlineCompletionProvider implements vscode.InlineCompletionItemProvider {
  private _baseUrl: string;
  private _fastModel: string;

  constructor(baseUrl?: string, fastModel?: string) {
    this._baseUrl = baseUrl ?? 'http://localhost:11434';
    this._fastModel = fastModel ?? 'inline-fast';
  }

  async provideInlineCompletionItems(
    document: vscode.TextDocument, position: vscode.Position, _context: vscode.InlineCompletionContext,
  ): Promise<vscode.InlineCompletionList | null> {
    const contextStr = buildInlineContext(
      document.lineCount,
      (idx) => document.lineAt(idx).text,
      document.uri.toString(true),
      position.line,
    );

    try {
      // Call the fast model LLM to generate a suggestion from the inline context.
      const suggestionText = await this._callFastModel(contextStr);
      const trimmed = suggestionText.trim().slice(0, 200);
      const suggestion = new vscode.InlineCompletionItem(
        trimmed, new vscode.Range(position, position),
      );
      return new vscode.InlineCompletionList([suggestion]);
    } catch (_err) {
      // LLM threw or timed out — fall back gracefully with empty list.
      console.warn('Inline completion LLM call failed, returning empty suggestions.');
      return new vscode.InlineCompletionList([]);
    }
  }

  /** Call the fast model to generate a suggestion from inline context. */
  private async _callFastModel(contextStr: string): Promise<string> {
    const client = createLLMClient({ provider: 'ollama', baseUrl: this._baseUrl, model: this._fastModel });
    let responseText = '';
    for await (const chunk of client.generateStream({ messages: [{ role: 'user', content: contextStr }] })) {
      responseText += chunk;
    }
    // Try to parse JSON and extract "suggestion" field.
    try {
      const parsed = JSON.parse(responseText);
      if (parsed && typeof parsed.suggestion === 'string') return parsed.suggestion;
    } catch (_parseErr) { /* not valid JSON — use raw text */ }
    // Return raw text trimmed to 200 chars max.
    return responseText.slice(0, 200);
  }

  handleAccepted(_item: vscode.InlineCompletionItem): void {}
}
