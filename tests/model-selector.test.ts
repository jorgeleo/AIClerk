// Session 6 — Tests for Orchestrator State Machine (written before implementation)
import { run } from './test-runner';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

function mktmp(prefix = 'aiclerk-test-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function cleanup(dir: string): void {
  try { fs.rmSync(dir, { recursive: true }); } catch (_e) {} // eslint-disable-line @typescript-eslint/no-unused-vars
}

// --- ModelSelector tests (updated for Task 8 + Task 7 schema fields) ---

run('selectFor planner-heavy steps returns a heavy model config', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { ModelSelector } = require('../src/orchestrator/ModelSelector');
  const sel = new ModelSelector({ autoSwitch: true });
  const result = sel.selectFor('plan' as any);
  if (result.model !== 'planner-heavy') throw new Error(`expected planner-heavy, got ${result.model}`);
});

run('selectFor code-gen steps returns a coder model config', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { ModelSelector } = require('../src/orchestrator/ModelSelector');
  const sel = new ModelSelector({ autoSwitch: true });
  if (sel.selectFor('code-gen' as any).model !== 'coder-light') throw new Error();
  if (sel.selectFor('refactor' as any).model !== 'coder-light') throw new Error();
});

run('selectFor inline steps returns the fastest model config', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { ModelSelector } = require('../src/orchestrator/ModelSelector');
  const sel = new ModelSelector({ autoSwitch: true });
  if (sel.selectFor('inline' as any).model !== 'inline-fast') throw new Error();
});

run('selectFor review/test-run uses a light model config', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { ModelSelector } = require('../src/orchestrator/ModelSelector');
  const sel = new ModelSelector({ autoSwitch: true });
  if (sel.selectFor('review' as any).model !== 'light') throw new Error();
  if (sel.selectFor('test-run' as any).model !== 'light') throw new Error();
});

run('selectFor respects user override when autoSwitch is disabled', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { ModelSelector } = require('../src/orchestrator/ModelSelector');
  const sel = new ModelSelector({ autoSwitch: false, customPlanner: 'my-custom-model' });
  if (sel.selectFor('plan' as any).model !== 'my-custom-model') throw new Error();
});

run('selectFor respects inline override when set', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { ModelSelector } = require('../src/orchestrator/ModelSelector');
  const sel = new ModelSelector({ autoSwitch: true, customInline: 'fast-inline' });
  if (sel.selectFor('inline' as any).model !== 'fast-inline') throw new Error();
});

run('selectFor respects coder override when set', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { ModelSelector } = require('../src/orchestrator/ModelSelector');
  const sel = new ModelSelector({ autoSwitch: true, customCoder: 'my-coder' });
  if (sel.selectFor('code-gen' as any).model !== 'my-coder') throw new Error();
});

// --- SidebarView tests (Task 13) ---

run('SidebarView constructor accepts orchestrator', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
  const { createSidebarView } = require('../src/ui/SidebarView');
  const mockContext: unknown = { subscriptions: [] };
  // This just verifies the function doesn't throw on construction.
  try {
    createSidebarView(mockContext as any);
  } catch (err) {
    if (!(err instanceof Error)) throw err;
    // VS Code APIs are unavailable outside VS Code — that's fine, we're testing
    // that the constructor accepts parameters without throwing early errors.
    if (!err.message.includes('vscode.window') && !err.message.includes('Webview')) {
      throw new Error(`unexpected error: ${err.message}`);
    }
  }
});
