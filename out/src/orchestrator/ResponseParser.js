"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseAgentResponse = parseAgentResponse;
/** Extract a JSON object from LLM output text. Returns null on parse failure. */
function parseAgentResponse(output) {
    if (!output || !output.trim())
        return null;
    // Look for the first complete {...} block (handles markdown code fences).
    const match = output.match(/\{[\s\S]*\}/);
    if (!match)
        return null;
    try {
        return JSON.parse(match[0]);
    }
    catch (_err) {
        // Malformed JSON — treat as unparseable.
        return null;
    }
}
//# sourceMappingURL=ResponseParser.js.map