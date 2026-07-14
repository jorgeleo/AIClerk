// Task D3 — Tests for ChatWebView progress + history (HTML renderers)
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

// D3-1: showPlanOverview renders steps with visual progress indicators
await check('buildPlanOverviewHTML includes step list and status', async () => {
  const ui = await import('../src/ui/chat-renderers.ts');

  const html = ui.buildPlanOverviewHTML({
    status: 'executing',
    totalSteps: 3,
    completedSteps: 1,
    steps: [
      { index: 0, description: 'Step one', status: 'done' },
      { index: 1, description: 'Step two', status: 'pending' },
      { index: 2, description: 'Step three', status: 'pending' },
    ],
  });

  if (!html.includes('Step one') || !html.includes('Step two')) {
    throw new Error(`missing steps in HTML: ${html}`);
  }
  assert.ok(html.includes('executing'));
});

// D3-2: showStepMessage appends new messages (tested via buildMessageHTML)
await check('buildMessageHTML renders agent and user roles correctly', async () => {
  const ui = await import('../src/ui/chat-renderers.ts');

  const agentMsg = ui.buildMessageHTML({ role: 'agent', content: 'Hello' });
  if (!agentMsg.includes('<b>Agent:</b>') || !agentMsg.includes('Hello')) throw new Error(`bad agent msg`);

  const userMsg = ui.buildMessageHTML({ role: 'user', content: 'Hi there' });
  if (!userMsg.includes('<b>You:</b>') || !userMsg.includes('Hi there')) throw new Error(`bad user msg`);
});

// D3-3: Artifact display uses the artifact_path field for preview
await check('buildMessageHTML shows artifact path when present', async () => {
  const ui = await import('../src/ui/chat-renderers.ts');

  const msg = ui.buildMessageHTML({ role: 'agent', content: 'Done!', artifactPath: '/tmp/output.txt' });

  if (!msg.includes('/tmp/output.txt')) throw new Error(`artifact path not rendered`);
});

// D3-4: Progress bar shows percentage based on completed/total steps
await check('buildPlanOverviewHTML renders progress with correct percentage', async () => {
  const ui = await import('../src/ui/chat-renderers.ts');

  const html = ui.buildPlanOverviewHTML({
    status: 'completed',
    totalSteps: 4,
    completedSteps: 2, // should be 50%
    steps: [
      { index: 0, description: 's1', status: 'done' },
      { index: 1, description: 's2', status: 'pending' },
      { index: 2, description: 's3', status: 'pending' },
      { index: 3, description: 's4', status: 'pending' },
    ],
  });

  if (!html.includes('50%') && !html.includes('width:50%')) throw new Error(`expected 50% in progress bar`);
});

// D3-5: Escape HTML to prevent XSS
await check('escapeHtml properly escapes dangerous characters', async () => {
  const ui = await import('../src/ui/chat-renderers.ts');

  const escaped = ui.escapeHtml('<script>alert(1)</script>');
  if (escaped.includes('<script>')) throw new Error(`xss not escaped: ${escaped}`);
});

if (failures > 0) process.exit(1);
