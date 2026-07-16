import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  applyEdits,
  computeFileHash,
  formatReadOutput,
  mapEditsOntoLive,
  normalizeForHash,
  parseEditBody,
  parseEditContent,
  SnapshotStore,
  stripWriteContent,
  type EditOperation,
} from '../src/hashline/HashlineEngine';
import { ToolRegistry } from '../src/tool-registry/ToolRegistry';
import { createDefaultConfig, mergeConfig } from '../src/config/AgentConfig';

let failures = 0;

async function check(name: string, test: () => void | Promise<void>): Promise<void> {
  try {
    await test();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures += 1;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`  ✗ ${name} — ${message}`);
  }
}

function edit(operation: EditOperation): EditOperation {
  return operation;
}

async function testHashing(): Promise<void> {
  await check('xxHash32 uses canonical seed-zero values', () => {
    assert.strictEqual(computeFileHash(''), '5D05');
    assert.strictEqual(computeFileHash('a'), '7456');
    assert.strictEqual(computeFileHash('abc'), '53FF');
    assert.strictEqual(computeFileHash('abcdefghijklmnopqrstuvwxyz'), '4D5F');
  });
  await check('hashing is deterministic and ignores trailing whitespace', () => {
    const normalized = normalizeForHash('one  \r\ntwo\t\n');
    assert.strictEqual(normalized, 'one\ntwo\n');
    assert.strictEqual(computeFileHash(normalized), computeFileHash('one  \r\ntwo\t\n'));
  });
}

async function testSnapshots(): Promise<void> {
  await check('snapshot ring keeps exactly four newest versions and exact bytes', () => {
    const store = new SnapshotStore();
    for (let version = 0; version < 5; version += 1) store.record('a.ts', `v${version}`);
    assert.deepStrictEqual(store.byPath('a.ts').map((item) => item.text), ['v4', 'v3', 'v2', 'v1']);
    assert.strictEqual(store.totalBytes, 8);
  });
  await check('snapshot lookup returns the newest matching normalized hash', () => {
    const store = new SnapshotStore();
    store.record('a.ts', 'same  ');
    store.record('a.ts', 'same');
    assert.strictEqual(store.byHash('a.ts', computeFileHash('same'))?.text, 'same');
  });
  await check('snapshot store evicts the least recently used path over 30 paths', () => {
    const store = new SnapshotStore();
    for (let index = 0; index < 30; index += 1) store.record(`p${index}`, `${index}`);
    assert.ok(store.byHash('p0', computeFileHash('0')));
    store.record('p30', '30');
    assert.strictEqual(store.pathCount, 30);
    assert.deepStrictEqual([store.byPath('p1').length, store.byPath('p0').length], [0, 1]);
  });
  await check('snapshot memory budget evicts old paths and stays accurate', () => {
    const store = new SnapshotStore();
    store.maxTotalBytes = 6;
    store.record('old.ts', '1234');
    store.record('new.ts', '5678');
    assert.strictEqual(store.byPath('old.ts').length, 0);
    assert.strictEqual(store.totalBytes, 4);
  });
}

async function testFormatting(): Promise<void> {
  await check('read output exactly formats the hash header and numbered lines', () => {
    const text = 'first\n  second\n';
    const expected = `[foo.ts#${computeFileHash(text)}]\n1:first\n2:  second\n3:`;
    assert.strictEqual(formatReadOutput('src/foo.ts', text), expected);
  });
  await check('read output shortens an absolute path outside the workspace', () => {
    const output = formatReadOutput('/external/project/foo.ts', 'x', '/workspace');
    assert.ok(output.startsWith(`[.../project/foo.ts#${computeFileHash('x')}]`));
  });
}

async function testParsing(): Promise<void> {
  await check('parser supports every planned edit command and preserves content', () => {
    const patch = `[foo.ts#AB3E]\nSWAP 2.=3:\n  replacement\n\nDEL 5\nINS BEFORE 1:\nhead-ish\nINS POST 6:\nafter\nINS HEAD:\nfirst\nINS TAIL:\nlast`;
    const parsed = parseEditBody(parseEditContent(patch))[0].operations;
    assert.deepStrictEqual(parsed, [
      edit({ type: 'SWAP', startLine: 2, endLine: 3, content: ['  replacement', ''] }),
      edit({ type: 'DEL', startLine: 5, endLine: 5, content: [] }),
      edit({ type: 'INS_BEFORE', anchorLine: 1, content: ['head-ish'] }),
      edit({ type: 'INS_POST', anchorLine: 6, content: ['after'] }),
      edit({ type: 'INS_HEAD', content: ['first'] }),
      edit({ type: 'INS_TAIL', content: ['last'] }),
    ]);
  });
  await check('parser handles multiple files and skips prose before commands', () => {
    const patch = `Here are the edits:\n[a.ts#AAAA]\nexplanation\nDEL 1\n[b.ts#BBBB]\nDEL 2`;
    const parsed = parseEditBody(parseEditContent(patch));
    assert.deepStrictEqual(parsed.map((section) => section.filePath), ['a.ts', 'b.ts']);
    assert.deepStrictEqual(parsed.map((section) => section.operations[0].startLine), [1, 2]);
  });
  await check('prefix stripping removes only recognized read prefixes', () => {
    const input = `[foo.ts#AB3E]\n>>> 1:  indented\n>> + 2:added\n12 apples: keep\nhttp://x:80`;
    assert.strictEqual(stripWriteContent(input), '\n  indented\nadded\n12 apples: keep\nhttp://x:80');
  });
}

async function testApplication(): Promise<void> {
  await check('edits use original line coordinates in one consistent pass', () => {
    const result = applyEdits('a\nb\nc\nd\ne', [
      edit({ type: 'DEL', startLine: 2, endLine: 3, content: [] }),
      edit({ type: 'INS_POST', anchorLine: 1, content: ['x'] }),
      edit({ type: 'SWAP', startLine: 4, endLine: 5, content: ['y'] }),
    ]);
    assert.strictEqual(result, 'a\nx\ny');
  });
  await check('before, post, head, and tail insertions use their named boundaries', () => {
    const result = applyEdits('a\nb', [
      edit({ type: 'INS_HEAD', content: ['head'] }),
      edit({ type: 'INS_POST', anchorLine: 1, content: ['post'] }),
      edit({ type: 'INS_BEFORE', anchorLine: 2, content: ['before'] }),
      edit({ type: 'INS_TAIL', content: ['tail'] }),
    ]);
    assert.strictEqual(result, 'head\na\npost\nbefore\nb\ntail');
  });
  await check('overlapping replacements fail instead of silently corrupting content', () => {
    assert.throws(() => applyEdits('a\nb\nc', [
      edit({ type: 'DEL', startLine: 1, endLine: 2, content: [] }),
      edit({ type: 'SWAP', startLine: 2, endLine: 3, content: ['x'] }),
    ]), /overlap/i);
  });
}

async function testRecovery(): Promise<void> {
  await check('stale edits remap exact blocks and insertion anchors after shifts', () => {
    const recovery = mapEditsOntoLive('a\nb\nc', 'new\na\nb\nc', [
      edit({ type: 'SWAP', startLine: 2, endLine: 3, content: ['done'] }),
      edit({ type: 'INS_POST', anchorLine: 1, content: ['after-a'] }),
    ]);
    assert.strictEqual(recovery.success, true);
    assert.strictEqual(applyEdits('new\na\nb\nc', recovery.newEdits!), 'new\na\nafter-a\ndone');
  });
  await check('head and tail recovery is invariant while ambiguous anchors fail', () => {
    const invariant = mapEditsOntoLive('a', 'changed', [
      edit({ type: 'INS_HEAD', content: ['h'] }),
      edit({ type: 'INS_TAIL', content: ['t'] }),
    ]);
    assert.strictEqual(invariant.success, true);
    const ambiguous = mapEditsOntoLive('same\ntarget\nsame', 'same\ntarget\nsame\ntarget', [
      edit({ type: 'INS_POST', anchorLine: 2, content: ['x'] }),
    ]);
    assert.strictEqual(ambiguous.success, false);
  });
}

async function testRegistryReads(root: string, filePath: string): Promise<void> {
  await check('hashline mode is opt-in and disabled reads stay unchanged', async () => {
    assert.strictEqual(await new ToolRegistry(root).readFile('foo.ts'), 'one\ntwo\nthree');
  });
  await check('enabled registry completes a fresh read-edit cycle', async () => {
    const registry = new ToolRegistry(root, { enableHashline: true });
    const header = (await registry.readFile('foo.ts')).split('\n')[0];
    const result = await registry.applyHashedEdit(`${header}\nSWAP 2:\nchanged`);
    assert.match(result, /applied/i);
    assert.strictEqual(fs.readFileSync(filePath, 'utf8'), 'one\nchanged\nthree');
  });
  await check('basename read headers still edit the original nested path', async () => {
    const nestedPath = path.join(root, 'src', 'nested.ts');
    fs.mkdirSync(path.dirname(nestedPath), { recursive: true });
    fs.writeFileSync(nestedPath, 'before');
    const registry = new ToolRegistry(root, { enableHashline: true });
    const header = (await registry.readFile('src/nested.ts')).split('\n')[0];
    await registry.applyHashedEdit(`${header}\nSWAP 1:\nafter`);
    assert.strictEqual(fs.readFileSync(nestedPath, 'utf8'), 'after');
  });
}

async function testRegistryRecovery(root: string, filePath: string): Promise<void> {
  await check('enabled registry recovers a stale edit from its snapshot', async () => {
    fs.writeFileSync(filePath, 'one\ntwo\nthree');
    const registry = new ToolRegistry(root, { enableHashline: true });
    const header = (await registry.readFile('foo.ts')).split('\n')[0];
    fs.writeFileSync(filePath, 'inserted\none\ntwo\nthree');
    const result = await registry.applyHashedEdit(`${header}\nDEL 2`);
    assert.match(result, /recovered/i);
    assert.strictEqual(fs.readFileSync(filePath, 'utf8'), 'inserted\none\nthree');
  });
  await check('unknown stale hashes fail with actionable guidance and do not write', async () => {
    fs.writeFileSync(filePath, 'current');
    const registry = new ToolRegistry(root, { enableHashline: true });
    const result = await registry.applyHashedEdit('[foo.ts#ABCD]\nDEL 1');
    assert.match(result, /Expected: ABCD/);
    assert.match(result, /Please re-read the file using `read` before editing\./);
    assert.strictEqual(fs.readFileSync(filePath, 'utf8'), 'current');
  });
}

async function testToolRegistry(): Promise<void> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hashline-'));
  const filePath = path.join(root, 'foo.ts');
  fs.writeFileSync(filePath, 'one\ntwo\nthree');
  try {
    await testRegistryReads(root, filePath);
    await testRegistryRecovery(root, filePath);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function testConfiguration(): Promise<void> {
  await check('hashline configuration is opt-in and can be overridden', () => {
    const defaults = createDefaultConfig();
    assert.strictEqual(defaults.enableHashline, false);
    assert.strictEqual(mergeConfig(defaults, { enableHashline: true }).enableHashline, true);
  });
  await check('extension manifest exposes the opt-in hashline setting', () => {
    const manifest = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
    const setting = manifest.contributes.configuration.properties['agent.enableHashline'];
    assert.deepStrictEqual({ type: setting.type, default: setting.default }, {
      type: 'boolean',
      default: false,
    });
  });
}

async function main(): Promise<void> {
  await testHashing();
  await testSnapshots();
  await testFormatting();
  await testParsing();
  await testApplication();
  await testRecovery();
  await testToolRegistry();
  await testConfiguration();
  if (failures > 0) process.exitCode = 1;
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
