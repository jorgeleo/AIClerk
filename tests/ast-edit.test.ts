import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { AstEditEngine } from '../src/ast-edit/AstEditEngine';
import { discoverFiles } from '../src/ast-edit/FileDiscoverer';
import {
  AUXILIARY_PARSERS,
  LANGUAGE_DEFINITIONS,
  detectLanguage,
  getParserAssetPath,
} from '../src/ast-edit/LanguageCatalog';
import { ToolRegistry } from '../src/tool-registry/ToolRegistry';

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

function makeWorkspace(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ast-edit-'));
}

function write(root: string, file: string, content: string): string {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
  return target;
}

async function withWorkspace(run: (root: string) => Promise<void>): Promise<void> {
  const root = makeWorkspace();
  try {
    await run(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function testLanguageDistribution(): Promise<void> {
  await check('ships at least 40 offline parsers with extension associations', () => {
    assert.ok(LANGUAGE_DEFINITIONS.length >= 40);
    for (const definition of LANGUAGE_DEFINITIONS) {
      assert.ok(definition.extensions.length > 0 || definition.filenames?.length
        || definition.filenamePatterns?.length, definition.id);
      assert.ok(fs.existsSync(getParserAssetPath(definition)), definition.id);
    }
  });
  await check('accounts for every parser asset as mapped or auxiliary', () => {
    const manifest = require('tree-sitter-wasm/manifest.json') as Record<string, string[]>;
    const accounted = new Set(LANGUAGE_DEFINITIONS.map((item) => item.parser));
    for (const parser of AUXILIARY_PARSERS) accounted.add(parser);
    const missing = Object.keys(manifest).filter((parser) => !accounted.has(parser));
    assert.deepStrictEqual(missing, []);
  });
}

async function testLanguageCatalogIntegrity(): Promise<void> {
  await check('maps every declared extension and special filename to its parser', () => {
    for (const definition of LANGUAGE_DEFINITIONS) {
      for (const extension of definition.extensions) {
        assert.strictEqual(detectLanguage(`file${extension}`)?.id, definition.id, extension);
      }
      for (const filename of definition.filenames ?? []) {
        assert.strictEqual(detectLanguage(filename)?.id, definition.id, filename);
      }
    }
  });
  await check('declares parser assets as production dependencies', () => {
    const manifest = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
    assert.strictEqual(manifest.dependencies['tree-sitter-wasm'], '^1.0.7');
    assert.strictEqual(manifest.dependencies['web-tree-sitter'], '^0.26.11');
  });
}

async function testLanguageDetection(): Promise<void> {
  await check('detects representative language and filename associations', () => {
    const expected = { 'a.ts': 'typescript', 'a.tsx': 'tsx', 'a.py': 'python',
      'a.rs': 'rust', 'a.go': 'go', 'Dockerfile': 'dockerfile', 'Makefile': 'make' };
    for (const [file, language] of Object.entries(expected)) {
      assert.strictEqual(detectLanguage(file)?.id, language, file);
    }
  });
  await check('detects every newly audited standalone grammar association', () => {
    const expected = auditedLanguageAssociations();
    for (const [file, language] of Object.entries(expected)) {
      assert.strictEqual(detectLanguage(file)?.id, language, file);
    }
  });
}

function auditedLanguageAssociations(): Record<string, string> {
  return {
    'view.component.html': 'angular', 'code.lisp': 'commonlisp', 'kernel.cu': 'cuda',
    'app.desktop': 'desktop', 'board.dts': 'devicetree', 'schema.dtd': 'dtd',
    '.editorconfig': 'editorconfig', 'view.erb': 'embedded-template',
    'effect.gdshader': 'gdshader', '.gitconfig': 'git-config',
    'git-rebase-todo': 'git-rebase', '.gitattributes': 'gitattributes',
    '.gitignore': 'gitignore', 'scene.tscn': 'godot-resource', 'api.mli': 'ocaml-interface',
    'data.psv': 'psv', 'rule.query.scm': 'tree-sitter-query', 'view.cshtml': 'razor',
    'requirements-dev.txt': 'requirements', 'code.scm': 'scheme', 'project.sln': 'sln',
    'ssh_config': 'ssh-config', 'page.templ': 'templ', 'data.tsv': 'tsv',
  };
}

async function testDiscovery(): Promise<void> {
  await check('discovers recursive globs while respecting gitignore', async () => {
    await withWorkspace(async (root) => {
      write(root, '.gitignore', 'ignored.ts\nignored-dir/\n');
      write(root, 'src/a.ts', 'a');
      write(root, 'src/nested/b.ts', 'b');
      write(root, 'ignored.ts', 'x');
      write(root, 'ignored-dir/c.ts', 'c');
      const files = await discoverFiles(root, 'src/**/*.ts');
      assert.deepStrictEqual(files.map((file) => path.relative(root, file)), [
        'src/a.ts', 'src/nested/b.ts',
      ]);
    });
  });
  await check('stops discovery at the configured maximum', async () => {
    await withWorkspace(async (root) => {
      for (let index = 0; index < 5; index += 1) write(root, `${index}.ts`, 'x');
      assert.strictEqual((await discoverFiles(root, '**/*.ts', { maxFiles: 2 })).length, 2);
    });
  });
}

async function testValidation(): Promise<void> {
  await check('rejects empty and duplicate structural patterns', async () => {
    await withWorkspace(async (root) => {
      const engine = new AstEditEngine(root);
      await assert.rejects(engine.astEdit([{ pat: '', out: 'x' }], ['.']), /empty/i);
      await assert.rejects(engine.astEdit([
        { pat: 'old($A)', out: 'new($A)' }, { pat: 'old($A)', out: 'again($A)' },
      ], ['.']), /duplicate/i);
    });
  });
  await check('rejects overlapping structural rewrites instead of corrupting code', async () => {
    await withWorkspace(async (root) => {
      write(root, 'sample.ts', 'outer(inner());');
      const engine = new AstEditEngine(root);
      await assert.rejects(engine.astEdit([
        { pat: 'outer($A)', out: 'first($A)' }, { pat: 'inner()', out: 'second()' },
      ], ['sample.ts']), /overlap/i);
    });
  });
  await check('rejects paths outside the workspace', async () => {
    await withWorkspace(async (root) => {
      const engine = new AstEditEngine(root);
      await assert.rejects(engine.astEdit(
        [{ pat: 'old($A)', out: 'new($A)' }], ['../outside.ts']), /outside workspace/i);
    });
  });
}

async function testTypeScriptRewrite(): Promise<void> {
  await check('captures variadic arguments and previews without writing', async () => {
    await withWorkspace(async (root) => {
      const source = 'oldName(first, second);\noldName();\n';
      const file = write(root, 'sample.ts', source);
      const result = await new AstEditEngine(root).astEdit(
        [{ pat: 'oldName($$$ARGS)', out: 'newName($$$ARGS)' }], ['sample.ts']);
      assert.deepStrictEqual([result.totalReplacements, result.filesTouched], [2, 1]);
      assert.match(result.changes[0].after, /newName/);
      assert.strictEqual(fs.readFileSync(file, 'utf8'), source);
    });
  });
  await check('applies every match bottom-up without shifting offsets', async () => {
    await withWorkspace(async (root) => {
      const file = write(root, 'sample.ts', 'oldName(1); oldName(2, 3);');
      const result = await new AstEditEngine(root).astEdit(
        [{ pat: 'oldName($$$ARGS)', out: 'renamed($$$ARGS)' }], ['sample.ts'], { apply: true });
      assert.strictEqual(result.applied, true);
      assert.strictEqual(fs.readFileSync(file, 'utf8'), 'renamed(1); renamed(2, 3);');
    });
  });
}

async function testStructuralPatterns(): Promise<void> {
  await check('rewrites repeated captures into optional chaining', async () => {
    await withWorkspace(async (root) => {
      write(root, 'sample.js', 'ready && ready();\nother && call();\n');
      const result = await new AstEditEngine(root).astEdit(
        [{ pat: '$A && $A()', out: '$A?.()' }], ['sample.js']);
      assert.strictEqual(result.totalReplacements, 1);
      assert.strictEqual(result.changes[0].after, 'ready?.()');
    });
  });
  await check('deletes calls and rewrites Rust call expressions', async () => {
    await withWorkspace(async (root) => {
      write(root, 'sample.js', 'console.log("debug");\nkeep();\n');
      write(root, 'sample.rs', 'fn main() { old_name(1, 2); }\n');
      const engine = new AstEditEngine(root);
      const deleted = await engine.astEdit([{ pat: 'console.log($$$ARGS)', out: '' }], ['sample.js']);
      const rust = await engine.astEdit(
        [{ pat: 'old_name($$$ARGS)', out: 'new_name($$$ARGS)' }], ['sample.rs']);
      assert.strictEqual(deleted.totalReplacements, 1);
      assert.strictEqual(rust.changes[0].after, 'new_name(1, 2)');
    });
  });
}

async function testUnicodeOffsets(): Promise<void> {
  await check('uses byte-safe offsets when source contains Unicode', async () => {
    await withWorkspace(async (root) => {
      const file = write(root, 'unicode.ts', 'const label = "é"; oldName(label);');
      await new AstEditEngine(root).astEdit(
        [{ pat: 'oldName($A)', out: 'newName($A)' }], ['unicode.ts'], { apply: true });
      assert.strictEqual(fs.readFileSync(file, 'utf8'), 'const label = "é"; newName(label);');
    });
  });
}

async function testGlobRewrite(): Promise<void> {
  await check('accepts a glob directly in the AST Edit paths list', async () => {
    await withWorkspace(async (root) => {
      write(root, 'src/a.ts', 'oldName(1);');
      write(root, 'src/b.js', 'oldName(2);');
      const result = await new AstEditEngine(root).astEdit(
        [{ pat: 'oldName($A)', out: 'newName($A)' }], ['src/**/*.ts']);
      assert.deepStrictEqual([result.filesSearched, result.totalReplacements], [1, 1]);
    });
  });
}

async function testErrorsAndPreviews(): Promise<void> {
  await check('collects malformed-file errors and still processes valid files', async () => {
    await withWorkspace(async (root) => {
      write(root, 'good.ts', 'oldName(1);');
      write(root, 'bad.ts', 'function broken( {');
      const result = await new AstEditEngine(root).astEdit(
        [{ pat: 'oldName($$$ARGS)', out: 'newName($$$ARGS)' }], ['.']);
      assert.strictEqual(result.totalReplacements, 1);
      assert.ok(result.parseErrors.some((error) => error.path.endsWith('bad.ts')));
    });
  });
  await check('failOnParseError prevents every write', async () => {
    await withWorkspace(async (root) => {
      const good = write(root, 'good.ts', 'oldName(1);');
      write(root, 'bad.ts', 'function broken( {');
      const promise = new AstEditEngine(root).astEdit(
        [{ pat: 'oldName($$$ARGS)', out: 'newName($$$ARGS)' }], ['.'],
        { apply: true, failOnParseError: true });
      await assert.rejects(promise, /parse/i);
      assert.strictEqual(fs.readFileSync(good, 'utf8'), 'oldName(1);');
    });
  });
}

async function testPreviewLimit(): Promise<void> {
  await check('preview snippets are capped at ten lines', async () => {
    await withWorkspace(async (root) => {
      const args = Array.from({ length: 12 }, (_, index) => `\n  value${index}`).join(',');
      write(root, 'long.ts', `oldName(${args}\n);`);
      const result = await new AstEditEngine(root).astEdit(
        [{ pat: 'oldName($$$ARGS)', out: 'newName($$$ARGS)' }], ['long.ts']);
      assert.ok(result.changes[0].before.split('\n').length <= 10);
      assert.ok(result.changes[0].after.split('\n').length <= 10);
    });
  });
}

async function testToolRegistry(): Promise<void> {
  await check('registry exposes readable dry-run and explicit apply results', async () => {
    await withWorkspace(async (root) => {
      const file = write(root, 'sample.ts', 'oldName(1);');
      const registry = new ToolRegistry(root);
      const input = { ops: [{ pat: 'oldName($$$ARGS)', out: 'newName($$$ARGS)' }],
        paths: ['sample.ts'] };
      assert.match(await registry.astEdit(input), /Preview: 1 replacement in 1 file/);
      assert.strictEqual(fs.readFileSync(file, 'utf8'), 'oldName(1);');
      assert.match(await registry.astEdit({ ...input, apply: true }), /Applied: 1 replacement/);
      assert.strictEqual(fs.readFileSync(file, 'utf8'), 'newName(1);');
    });
  });
}

async function main(): Promise<void> {
  await testLanguageDistribution();
  await testLanguageCatalogIntegrity();
  await testLanguageDetection();
  await testDiscovery();
  await testValidation();
  await testTypeScriptRewrite();
  await testStructuralPatterns();
  await testUnicodeOffsets();
  await testGlobRewrite();
  await testErrorsAndPreviews();
  await testPreviewLimit();
  await testToolRegistry();
  if (failures > 0) process.exitCode = 1;
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
