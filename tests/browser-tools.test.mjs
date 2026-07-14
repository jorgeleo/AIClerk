// Task 1: ToolRegistry — Browser Automation Tools Stub (§3.6)
import assert from 'node:assert';

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await check('navigateUrl() throws when browser tools are disabled', async () => {
  const { ToolRegistry } = await import('../src/tool-registry/ToolRegistry.js');
  const reg = new ToolRegistry('/tmp/test-workspace');
  try {
    await reg.navigateUrl('https://example.com');
    throw new Error('should have thrown for disabled browser tools');
  } catch (err) {
    assert.ok(err instanceof Error);
    assert.ok(
      err.message.includes('Browser tools disabled') || err.message.includes('agent.enableBrowser'),
      `Expected message about enabling browser tools, got: ${err.message}`
    );
  }
});

await check('clickElement() throws when browser tools are disabled', async () => {
  const { ToolRegistry } = await import('../src/tool-registry/ToolRegistry.js');
  const reg = new ToolRegistry('/tmp/test-workspace');
  try {
    await reg.clickElement('.my-button');
    throw new Error('should have thrown for disabled browser tools');
  } catch (err) {
    assert.ok(err instanceof Error);
    assert.ok(
      err.message.includes('Browser tools disabled') || err.message.includes('agent.enableBrowser'),
      `Expected message about enabling browser tools, got: ${err.message}`
    );
  }
});

await check('fillInput() throws when browser tools are disabled', async () => {
  const { ToolRegistry } = await import('../src/tool-registry/ToolRegistry.js');
  const reg = new ToolRegistry('/tmp/test-workspace');
  try {
    await reg.fillInput('#username', 'alice');
    throw new Error('should have thrown for disabled browser tools');
  } catch (err) {
    assert.ok(err instanceof Error);
    assert.ok(
      err.message.includes('Browser tools disabled') || err.message.includes('agent.enableBrowser'),
      `Expected message about enabling browser tools, got: ${err.message}`
    );
  }
});

await check('evaluateScript() throws when browser tools are disabled', async () => {
  const { ToolRegistry } = await import('../src/tool-registry/ToolRegistry.js');
  const reg = new ToolRegistry('/tmp/test-workspace');
  try {
    await reg.evaluateScript("document.title");
    throw new Error('should have thrown for disabled browser tools');
  } catch (err) {
    assert.ok(err instanceof Error);
    assert.ok(
      err.message.includes('Browser tools disabled') || err.message.includes('agent.enableBrowser'),
      `Expected message about enabling browser tools, got: ${err.message}`
    );
  }
});

if (failures > 0) process.exit(1);
