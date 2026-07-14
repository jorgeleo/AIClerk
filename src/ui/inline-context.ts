/** Build context string from document lines around the cursor position. */
export function buildInlineContext(
  lineCount: number,
  getLineText: (idx: number) => string,
  uriString: string,
  positionLine: number,
  windowSize = 5,
): string {
  const startLine = Math.max(0, positionLine - windowSize);
  const endLine = Math.min(lineCount - 1, positionLine + windowSize);

  const lines: string[] = [];
  for (let i = startLine; i <= endLine; i++) {
    lines.push(`${i + 1}: ${getLineText(i)}`);
  }

  return `File: ${uriString}\nContext:\n${lines.join('\n')}`;
}
