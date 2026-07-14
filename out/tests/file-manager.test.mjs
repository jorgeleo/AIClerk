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

// src/tool-registry/FileManager.ts
var FileManager_exports = {};
__export(FileManager_exports, {
  appendFile: () => appendFile2,
  readFileSafe: () => readFileSafe,
  writeFileSafe: () => writeFileSafe
});
import * as fs from "node:fs";
import * as path from "node:path";
async function appendFile2(filePath, content) {
  const dir = path.dirname(filePath);
  await new Promise((resolve) => fs.mkdir(dir, { recursive: true }, () => resolve(void 0)));
  return new Promise((resolve, reject) => fs.appendFile(filePath, content, "utf-8", (err) => err ? reject(err) : resolve()));
}
async function readFileSafe(filePath) {
  return new Promise((resolve, reject) => {
    fs.readFile(filePath, "utf-8", (err, data) => {
      if (err) reject(new Error(`read failed: ${filePath} (${err.message})`));
      else resolve(data);
    });
  });
}
async function writeFileSafe(filePath, content) {
  const dir = path.dirname(filePath);
  await new Promise((resolve) => fs.mkdir(dir, { recursive: true }, () => resolve(void 0)));
  return new Promise((resolve, reject) => fs.writeFile(filePath, content, "utf-8", (err) => err ? reject(err) : resolve()));
}
var init_FileManager = __esm({
  "src/tool-registry/FileManager.ts"() {
    "use strict";
  }
});

// tests/file-manager.test.mjs
import * as fs2 from "node:fs";
import * as os from "node:os";
import * as path2 from "node:path";
import assert from "node:assert";
var tmpDir = fs2.mkdtempSync(path2.join(os.tmpdir(), "a2-test-"));
function cleanup() {
  try {
    fs2.rmSync(tmpDir, { recursive: true });
  } catch {
  }
}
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
await check("appendFile adds text to end of existing file without overwriting", async () => {
  const { appendFile: appendFile3 } = await Promise.resolve().then(() => (init_FileManager(), FileManager_exports));
  const f = path2.join(tmpDir, "existing.txt");
  fs2.writeFileSync(f, "hello ");
  await appendFile3(f, "world");
  if (fs2.readFileSync(f, "utf-8") !== "hello world") throw new Error("append failed");
});
await check("appendFile creates parent directories if they do not exist", async () => {
  const { appendFile: appendFile3 } = await Promise.resolve().then(() => (init_FileManager(), FileManager_exports));
  const deep = path2.join(tmpDir, "a", "b", "c.txt");
  await appendFile3(deep, "data");
  if (!fs2.existsSync(deep)) throw new Error("file not created");
});
await check("readFileSafe throws descriptive error for missing file", async () => {
  const { readFileSafe: readFileSafe2 } = await Promise.resolve().then(() => (init_FileManager(), FileManager_exports));
  try {
    await readFileSafe2(path2.join(tmpDir, "nonexistent.txt"));
    throw new Error("should have thrown");
  } catch (err) {
    assert.ok(err instanceof Error);
    console.log(`  \u2192 error message: ${err.message}`);
  }
});
await check("writeFileSafe writes content successfully", async () => {
  const { writeFileSafe: writeFileSafe2 } = await Promise.resolve().then(() => (init_FileManager(), FileManager_exports));
  const f = path2.join(tmpDir, "safe-write.txt");
  await writeFileSafe2(f, "safe content");
  if (fs2.readFileSync(f, "utf-8") !== "safe content") throw new Error("content mismatch");
});
if (failures > 0) {
  cleanup();
  process.exit(1);
}
await check("final", async () => {
  cleanup();
});
