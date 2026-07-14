"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Session 6 — Tests for Response Parser (written before implementation)
const test_runner_1 = require("./test-runner");
(0, test_runner_1.run)('parseAgentResponse extracts JSON objects from LLM output', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const parser = require('../src/orchestrator/ResponseParser');
    const output = `Here's my response:\n\n{"artifact": "step_output.txt", "summary": "Done"}`;
    const result = parser.parseAgentResponse(output);
    if (result.artifact !== 'step_output.txt')
        throw new Error('artifact mismatch');
    if (result.summary !== 'Done')
        throw new Error('summary mismatch');
});
(0, test_runner_1.run)('parseAgentResponse returns null when no JSON object is found', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const parser = require('../src/orchestrator/ResponseParser');
    const result = parser.parseAgentResponse('Just some plain text without any JSON.');
    if (result !== null)
        throw new Error(`expected null, got ${JSON.stringify(result)}`);
});
(0, test_runner_1.run)('parseAgentResponse returns null for empty input', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const parser = require('../src/orchestrator/ResponseParser');
    const result = parser.parseAgentResponse('');
    if (result !== null)
        throw new Error(`expected null, got ${JSON.stringify(result)}`);
});
(0, test_runner_1.run)('parseAgentResponse returns null for malformed JSON', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const parser = require('../src/orchestrator/ResponseParser');
    const result = parser.parseAgentResponse('{broken json}');
    if (result !== null)
        throw new Error(`expected null for broken JSON, got ${JSON.stringify(result)}`);
});
//# sourceMappingURL=response-parser.test.js.map