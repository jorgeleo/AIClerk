// Minimal test runner using only Node.js built-ins.

function pass(name: string): void {
  console.log(`  ✓ ${name}`);
}

function fail(name: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`  ✗ ${name} — ${message}`);
  process.exitCode = 1;
}

function isPromise(value: unknown): value is Promise<void> {
  return typeof (value as Promise<void> | undefined)?.then === 'function';
}

export function run(name: string, test: () => void | Promise<void>): void {
  try {
    const result = test();
    if (!isPromise(result)) {
      pass(name);
      return;
    }
    void result.then(() => pass(name), (error) => fail(name, error));
  } catch (error) {
    fail(name, error);
  }
}
