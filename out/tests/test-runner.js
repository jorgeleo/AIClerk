"use strict";
// Minimal test runner using only Node.js built-ins.
Object.defineProperty(exports, "__esModule", { value: true });
exports.run = run;
function pass(name) {
    console.log(`  ✓ ${name}`);
}
function fail(name, error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`  ✗ ${name} — ${message}`);
    process.exitCode = 1;
}
function isPromise(value) {
    return typeof value?.then === 'function';
}
function run(name, test) {
    try {
        const result = test();
        if (!isPromise(result)) {
            pass(name);
            return;
        }
        void result.then(() => pass(name), (error) => fail(name, error));
    }
    catch (error) {
        fail(name, error);
    }
}
//# sourceMappingURL=test-runner.js.map