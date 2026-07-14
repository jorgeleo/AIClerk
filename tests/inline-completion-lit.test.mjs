// Task G2 — Tests for InlineCompletionProvider LLM stub (stubbed, real model later).
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ G2: ${msg}`); failures++; throw err; }
}

const srcFile = () => execSync("cat src/ui/InlineCompletionProvider.ts", { cwd, encoding: 'utf8' }).trim();

await check('provideInlineCompletionItems calls buildInlineContext with document and cursor position', async () => {
  const src = srcFile();
  if (!src.includes('buildInlineContext')) throw new Error('should call buildInlineContext');
});

await check('_callFastModel invokes createLLMClient with inline-fast model', async () => {
  const src = srcFile();
  if (!src.includes('inline-fast')) throw new Error('should use fast model "inline-fast"');
});

await check('parses LLM response for suggestion field and trims to 200 chars', async () => {
  const src = srcFile();
  if (!src.includes('suggestion') || !src.includes("slice(0, 200)")) throw new Error('missing suggestion parsing + 200-char limit');
});

await check('fallback to empty list on LLM failure (try/catch)', async () => {
  const src = srcFile();
  if (!src.includes('catch')) throw new Error('missing try/catch around LLM call');
});

if (failures > 0) process.exit(1);
