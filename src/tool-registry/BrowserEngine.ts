/** Configuration for browser automation in ToolRegistry. */
export interface BrowserConfig {
  /** Whether to enable browser tools (default: false). */
  enableBrowser?: boolean;
}

/** A recorded action from a stub-mode engine. */
export type BrowserAction =
  | { type: 'navigate'; url: string }
  | { type: 'click'; selector: string }
  | { type: 'fill'; selector: string; value: string }
  | { type: 'script'; expression: string };

/** Callback for recording actions in stub mode. */
export interface BrowserEngineCallbacks {
  onAction?: (action: BrowserAction) => void;
}

/** Create a browser engine — stub mode (no external deps). */
export function createBrowserEngine(
  config: BrowserConfig,
  callbacks?: BrowserEngineCallbacks,
): BrowserEngine | null {
  if (!config.enableBrowser) return null;
  return new BrowserEngine(callbacks);
}

/** Minimal browser engine in stub mode (records actions without Playwright). */
export class BrowserEngine {
  constructor(private _callbacks: BrowserEngineCallbacks = {}) {}

  /** Record an action and invoke the callback. */
  private _record(action: BrowserAction): void {
    this._callbacks.onAction?.(action);
  }

  async navigateUrl(url: string): Promise<void> {
    if (!url || !/^https?:\/\//i.test(url)) {
      throw new Error(`Invalid URL format: ${url}`);
    }
    this._record({ type: 'navigate', url });
  }

  async clickElement(selector: string): Promise<void> {
    if (!selector) throw new Error('click requires a selector');
    this._record({ type: 'click', selector });
  }

  async fillInput(selector: string, value: string): Promise<void> {
    if (!selector) throw new Error('fill requires a selector');
    if (value == null) throw new Error('fill requires a value');
    this._record({ type: 'fill', selector, value });
  }

  async evaluateScript(expression: string): Promise<unknown> {
    if (!expression) throw new Error('evaluateScript requires an expression');
    this._record({ type: 'script', expression });
    return null; // stub always returns null.
  }
}
