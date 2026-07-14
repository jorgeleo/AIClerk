// Task D1 — Tests for fetchAvailableModels (SidebarView model loading)
import assert from 'node:assert';
import http from 'node:http';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

// D1-1: fetchAvailableModels loads models from Ollama API
await check('fetchAvailableModels loads model names from /api/tags', async () => {
  const ui = await import('../src/ui/model-utils.ts');

  const modelsData = JSON.stringify({
    models: [
      { name: 'qwen2.5-coder:7b' },
      { name: 'codestral:latest' },
      { name: 'llama-3.1:8b' },
    ],
  });

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(modelsData);
  });

  await new Promise(resolve => server.listen(19876, resolve));

  try {
    const models = await ui.fetchAvailableModels('http://localhost:19876');

    if (models.length !== 3) throw new Error(`expected 3 models, got ${models.length}`);
    assert.ok(models.includes('qwen2.5-coder:7b'));
    assert.ok(models.includes('codestral:latest'));
    assert.ok(models.includes('llama-3.1:8b'));
  } finally {
    server.close();
  }
});

// D1-2: fetchAvailableModels returns fallback array when server is unavailable
await check('fetchAvailableModels falls back to defaults on network error', async () => {
  const ui = await import('../src/ui/model-utils.ts');
  // Port with no listener — will throw ECONNREFUSED.
  const models = await ui.fetchAvailableModels('http://localhost:91234');

  if (models.length < 1) throw new Error(`expected fallback models, got ${JSON.stringify(models)}`);
});

// D1-3: DEFAULT_OLLAMA_URL constant is set correctly
await check('DEFAULT_OLLAMA_URL defaults to localhost:11434', async () => {
  const ui = await import('../src/ui/model-utils.ts');
  if (ui.DEFAULT_OLLAMA_URL !== 'http://localhost:11434') {
    throw new Error(`expected default URL, got ${ui.DEFAULT_OLLAMA_URL}`);
  }
});

if (failures > 0) process.exit(1);
