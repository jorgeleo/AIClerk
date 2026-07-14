"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Task A1 — Tests for ShellExecutor (written before implementation)
const test_runner_1 = require("./test-runner");
const { runCommand, getGitStatus } = require('../src/tool-registry/ShellExecutor');
const assert = require('node:assert');
(0, test_runner_1.run)('runCommand executes echo and captures stdout', async () => {
    const result = await runCommand('echo hello');
    if (!result.stdout.includes('hello'))
        throw new Error(`expected "hello" in output, got "${result.stdout}"`);
});
(0, test_runner_1.run)('rejects commands containing semicolons', async () => {
    try {
        await runCommand('ls; echo hacked');
        throw new Error('should have thrown');
    }
    catch (err) {
        assert.ok(err instanceof Error && err.message.toLowerCase().includes('rejected'));
    }
});
(0, test_runner_1.run)('rejects commands with backticks', async () => {
    try {
        await runCommand('echo `whoami`');
        throw new Error('should have thrown');
    }
    catch (err) {
        assert.ok(err instanceof Error && err.message.toLowerCase().includes('rejected'));
    }
});
(0, test_runner_1.run)('getGitStatus returns something when inside a repo', async () => {
    const output = await getGitStatus();
    if (typeof output !== 'string')
        throw new Error(`expected string, got ${typeof output}`);
});
//# sourceMappingURL=shell-executor.test.js.map