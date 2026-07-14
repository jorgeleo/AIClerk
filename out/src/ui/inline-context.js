"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildInlineContext = buildInlineContext;
/** Build context string from document lines around the cursor position. */
function buildInlineContext(lineCount, getLineText, uriString, positionLine, windowSize = 5) {
    const startLine = Math.max(0, positionLine - windowSize);
    const endLine = Math.min(lineCount - 1, positionLine + windowSize);
    const lines = [];
    for (let i = startLine; i <= endLine; i++) {
        lines.push(`${i + 1}: ${getLineText(i)}`);
    }
    return `File: ${uriString}\nContext:\n${lines.join('\n')}`;
}
//# sourceMappingURL=inline-context.js.map