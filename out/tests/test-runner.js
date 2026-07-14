"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.run = run;
const results = [];
let failures = 0;
function run(name, fn) {
    try {
        fn();
        console.log(`  ✓ ${name}`);
        results.push({ name, passed: true });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`  ✗ ${name} — ${msg}`);
        results.push({ name, passed: false, error: msg });
        failures++;
    }
}
//# sourceMappingURL=test-runner.js.map