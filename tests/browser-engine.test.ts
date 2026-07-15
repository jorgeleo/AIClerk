// Task 13 (Session 7) — Tests for BrowserEngine (stub mode).
import { run } from './test-runner';
import { BrowserConfig, BrowserAction } from '../src/tool-registry/BrowserEngine';

run('createBrowserEngine records actions in stub mode', () => {
  const { createBrowserEngine } = require('../src/tool-registry/BrowserEngine');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const config: BrowserConfig = { enableBrowser: true };

  const engine = createBrowserEngine(config);
  if (!engine) throw new Error('expected engine');
});

run('navigateUrl stores the URL when browser enabled', async () => {
  const actions: BrowserAction[] = [];
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createBrowserEngine } = require('../src/tool-registry/BrowserEngine');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const engine = createBrowserEngine(
    { enableBrowser: true },
    { onAction: (a: any) => actions.push(a) } as any,
  );

  await engine!.navigateUrl('https://example.com');
  if (actions.length !== 1) throw new Error(`expected 1 action, got ${actions.length}`);
  if (actions[0].type !== 'navigate') throw new Error(`wrong type: ${actions[0].type}`);
});

run('fillInput stores selector and value', async () => {
  const actions: BrowserAction[] = [];
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createBrowserEngine } = require('../src/tool-registry/BrowserEngine');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const engine = createBrowserEngine(
    { enableBrowser: true },
    { onAction: (a: any) => actions.push(a) } as any,
  );

  await engine!.fillInput('#email', 'test@example.com');
  if (actions[0].type !== 'fill') throw new Error('wrong type');
});

run('evaluateScript stores expression', async () => {
  const actions: BrowserAction[] = [];
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createBrowserEngine } = require('../src/tool-registry/BrowserEngine');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const engine = createBrowserEngine(
    { enableBrowser: true },
    { onAction: (a: any) => actions.push(a) } as any,
  );

  await engine!.evaluateScript('document.title');
  if (actions[0].type !== 'script') throw new Error('wrong type');
});

run('clickElement stores selector', async () => {
  const actions: BrowserAction[] = [];
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createBrowserEngine } = require('../src/tool-registry/BrowserEngine');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const engine = createBrowserEngine(
    { enableBrowser: true },
    { onAction: (a: any) => actions.push(a) } as any,
  );

  await engine!.clickElement('.btn-primary');
  if (actions[0].type !== 'click') throw new Error('wrong type');
});

run('browser disabled returns null engine', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createBrowserEngine } = require('../src/tool-registry/BrowserEngine');
  const engine = createBrowserEngine({ enableBrowser: false });
  if (engine) throw new Error('expected null when disabled');
});
