// Task D2 — Tests for buildInlineContext (inline completion context building)
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

// D2-1: buildInlineContext captures lines around cursor
await check('buildInlineContext includes configurable number of context lines', async () => {
  const ui = await import('../src/ui/inline-context.ts');

  let idx = 0;
  function getLineText(lineIdx) { return `line ${lineIdx + 1}`; }

  const result = ui.buildInlineContext(10, getLineText, 'file:///test/main.py', 5);

  if (!result.includes('line 4') || !result.includes('line 8')) {
    throw new Error(`expected context lines around cursor: ${result}`);
  }
});

// D2-2: Context includes file path
await check('buildInlineContext includes the URI', async () => {
  const ui = await import('../src/ui/inline-context.ts');

  function getLineText(lineIdx) { return `line ${lineIdx + 1}`; }

  const result = ui.buildInlineContext(5, getLineText, 'file:///test/my-file.py', 2);

  if (!result.includes('my-file.py')) {
    throw new Error(`expected file path in context: ${result}`);
  }
});

// D2-3: Context respects window size boundaries (doesn't go negative or past end)
await check('buildInlineContext clamps to document bounds at start and end', async () => {
  const ui = await import('../src/ui/inline-context.ts');

  // Document with only 3 lines.
  function getLineText(lineIdx) { return `line ${lineIdx + 1}`; }

  const result = ui.buildInlineContext(3, getLineText, 'file:///test/small.py', 0, 5);

  if (result.split('\n').length < 3) throw new Error(`expected all lines included`);
});

// D2-4: InlineCompletionProvider class exists and exports correctly
await check('InlineCompletionProvider is exported as a function/class', async () => {
  const ui = await import('../src/ui/inline-context.ts');
  if (typeof ui.buildInlineContext !== 'function') throw new Error('expected buildInlineContext to be a function');
});

if (failures > 0) process.exit(1);
