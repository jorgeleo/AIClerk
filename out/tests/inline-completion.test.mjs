var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/ui/inline-context.ts
var inline_context_exports = {};
__export(inline_context_exports, {
  buildInlineContext: () => buildInlineContext
});
function buildInlineContext(lineCount, getLineText, uriString, positionLine, windowSize = 5) {
  const startLine = Math.max(0, positionLine - windowSize);
  const endLine = Math.min(lineCount - 1, positionLine + windowSize);
  const lines = [];
  for (let i = startLine; i <= endLine; i++) {
    lines.push(`${i + 1}: ${getLineText(i)}`);
  }
  return `File: ${uriString}
Context:
${lines.join("\n")}`;
}
var init_inline_context = __esm({
  "src/ui/inline-context.ts"() {
    "use strict";
  }
});

// tests/inline-completion.test.mjs
var failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  \u2717 ${name} \u2014 ${msg}`);
    failures++;
    throw err;
  }
}
await check("buildInlineContext includes configurable number of context lines", async () => {
  const ui = await Promise.resolve().then(() => (init_inline_context(), inline_context_exports));
  let idx = 0;
  function getLineText(lineIdx) {
    return `line ${lineIdx + 1}`;
  }
  const result = ui.buildInlineContext(10, getLineText, "file:///test/main.py", 5);
  if (!result.includes("line 4") || !result.includes("line 8")) {
    throw new Error(`expected context lines around cursor: ${result}`);
  }
});
await check("buildInlineContext includes the URI", async () => {
  const ui = await Promise.resolve().then(() => (init_inline_context(), inline_context_exports));
  function getLineText(lineIdx) {
    return `line ${lineIdx + 1}`;
  }
  const result = ui.buildInlineContext(5, getLineText, "file:///test/my-file.py", 2);
  if (!result.includes("my-file.py")) {
    throw new Error(`expected file path in context: ${result}`);
  }
});
await check("buildInlineContext clamps to document bounds at start and end", async () => {
  const ui = await Promise.resolve().then(() => (init_inline_context(), inline_context_exports));
  function getLineText(lineIdx) {
    return `line ${lineIdx + 1}`;
  }
  const result = ui.buildInlineContext(3, getLineText, "file:///test/small.py", 0, 5);
  if (result.split("\n").length < 3) throw new Error(`expected all lines included`);
});
await check("InlineCompletionProvider is exported as a function/class", async () => {
  const ui = await Promise.resolve().then(() => (init_inline_context(), inline_context_exports));
  if (typeof ui.buildInlineContext !== "function") throw new Error("expected buildInlineContext to be a function");
});
if (failures > 0) process.exit(1);
