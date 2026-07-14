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

// src/ui/model-utils.ts
var model_utils_exports = {};
__export(model_utils_exports, {
  DEFAULT_OLLAMA_URL: () => DEFAULT_OLLAMA_URL,
  fetchAvailableModels: () => fetchAvailableModels
});
async function fetchAvailableModels(baseUrl) {
  try {
    const url = baseUrl ?? DEFAULT_OLLAMA_URL;
    const response = await fetch(`${url}/api/tags`);
    if (response.ok) {
      const body = await response.json();
      return body.models?.map((m) => m.name).filter(Boolean) ?? [];
    }
  } catch (_err) {
  }
  return ["qwen2.5-coder:7b", "codestral:latest"];
}
var DEFAULT_OLLAMA_URL;
var init_model_utils = __esm({
  "src/ui/model-utils.ts"() {
    "use strict";
    DEFAULT_OLLAMA_URL = "http://localhost:11434";
  }
});

// tests/sidebar-models.test.mjs
import assert from "node:assert";
import http from "node:http";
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
await check("fetchAvailableModels loads model names from /api/tags", async () => {
  const ui = await Promise.resolve().then(() => (init_model_utils(), model_utils_exports));
  const modelsData = JSON.stringify({
    models: [
      { name: "qwen2.5-coder:7b" },
      { name: "codestral:latest" },
      { name: "llama-3.1:8b" }
    ]
  });
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(modelsData);
  });
  await new Promise((resolve) => server.listen(19876, resolve));
  try {
    const models = await ui.fetchAvailableModels("http://localhost:19876");
    if (models.length !== 3) throw new Error(`expected 3 models, got ${models.length}`);
    assert.ok(models.includes("qwen2.5-coder:7b"));
    assert.ok(models.includes("codestral:latest"));
    assert.ok(models.includes("llama-3.1:8b"));
  } finally {
    server.close();
  }
});
await check("fetchAvailableModels falls back to defaults on network error", async () => {
  const ui = await Promise.resolve().then(() => (init_model_utils(), model_utils_exports));
  const models = await ui.fetchAvailableModels("http://localhost:91234");
  if (models.length < 1) throw new Error(`expected fallback models, got ${JSON.stringify(models)}`);
});
await check("DEFAULT_OLLAMA_URL defaults to localhost:11434", async () => {
  const ui = await Promise.resolve().then(() => (init_model_utils(), model_utils_exports));
  if (ui.DEFAULT_OLLAMA_URL !== "http://localhost:11434") {
    throw new Error(`expected default URL, got ${ui.DEFAULT_OLLAMA_URL}`);
  }
});
if (failures > 0) process.exit(1);
