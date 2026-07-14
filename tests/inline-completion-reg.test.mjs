// Task G1 — Tests for InlineCompletionProvider registration in extension.ts
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ G1: ${msg}`); failures++; throw err; }
}

await check('extension.ts registers InlineCompletionProvider via registerInlineCompletionItemProvider', async () => {
  const extSrc = execSync("cat src/extension.ts", { cwd, encoding: 'utf8' });
  
  if (!extSrc.includes('registerInlineCompletionItemProvider')) throw new Error('missing registration call');
  if (!extSrc.includes('InlineCompletionProvider')) throw new Error('should create InlineCompletionProvider instance');
});

await check('provider receives TextDocument and Position parameters', () => {
  const src = execSync("cat src/ui/InlineCompletionProvider.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('TextDocument') || !src.includes('Position')) throw new Error('should accept document and position');
});

await check('handleAccepted applies WorkspaceEdit at insertion point (stubbed)', () => {
  const src = execSync("cat src/ui/InlineCompletionProvider.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('handleAccepted')) throw new Error('missing handleAccepted method');
});

if (failures > 0) process.exit(1);
