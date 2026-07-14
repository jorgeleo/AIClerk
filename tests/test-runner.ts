// Minimal test runner — uses only Node.js built-ins (no external deps).
import * as assert from 'node:assert';

const results: Array<{ name: string; passed: boolean; error?: string }> = [];
let failures = 0;

export function run(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    results.push({ name, passed: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  ✗ ${name} — ${msg}`);
    results.push({ name, passed: false, error: msg });
    failures++;
  }
}
