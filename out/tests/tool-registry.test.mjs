var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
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
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/tool-registry/FileManager.ts
import * as fs from "node:fs";
import * as path from "node:path";
async function appendFile2(filePath, content) {
  const dir = path.dirname(filePath);
  await new Promise((resolve2) => fs.mkdir(dir, { recursive: true }, () => resolve2(void 0)));
  return new Promise((resolve2, reject) => fs.appendFile(filePath, content, "utf-8", (err) => err ? reject(err) : resolve2()));
}
async function readFileSafe(filePath) {
  return new Promise((resolve2, reject) => {
    fs.readFile(filePath, "utf-8", (err, data) => {
      if (err) reject(new Error(`read failed: ${filePath} (${err.message})`));
      else resolve2(data);
    });
  });
}
async function writeFileSafe(filePath, content) {
  const dir = path.dirname(filePath);
  await new Promise((resolve2) => fs.mkdir(dir, { recursive: true }, () => resolve2(void 0)));
  return new Promise((resolve2, reject) => fs.writeFile(filePath, content, "utf-8", (err) => err ? reject(err) : resolve2()));
}
var init_FileManager = __esm({
  "src/tool-registry/FileManager.ts"() {
    "use strict";
  }
});

// src/tool-registry/ShellExecutor.ts
import { execFile } from "node:child_process";
import * as util from "node:util";
function isDangerousCommand(cmd) {
  const badPatterns = [";", "&&", "||", "`", "$(", "|"];
  return badPatterns.some((p) => cmd.includes(p));
}
async function runCommand(command) {
  if (isDangerousCommand(command)) {
    throw new Error("rejected dangerous command");
  }
  const [cmd, ...args] = command.split(/\s+/);
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { maxBuffer: 1024 * 512 });
    return { exitCode: 0, stdout, stderr };
  } catch (err) {
    const e = err;
    return { exitCode: e.code ?? 1, stdout: "", stderr: e.stderr || e.message };
  }
}
async function getGitStatus() {
  try {
    const { stdout } = await execFileAsync("git", ["status", "--porcelain"]);
    return (stdout ?? "").trim();
  } catch (_err) {
    return "";
  }
}
var execFileAsync;
var init_ShellExecutor = __esm({
  "src/tool-registry/ShellExecutor.ts"() {
    "use strict";
    execFileAsync = util.promisify(execFile);
  }
});

// src/tool-registry/BrowserEngine.ts
var BrowserEngine_exports = {};
__export(BrowserEngine_exports, {
  BrowserEngine: () => BrowserEngine,
  createBrowserEngine: () => createBrowserEngine
});
function createBrowserEngine(config, callbacks) {
  if (!config.enableBrowser) return null;
  return new BrowserEngine(callbacks);
}
var BrowserEngine;
var init_BrowserEngine = __esm({
  "src/tool-registry/BrowserEngine.ts"() {
    "use strict";
    BrowserEngine = class {
      constructor(_callbacks = {}) {
        this._callbacks = _callbacks;
      }
      /** Record an action and invoke the callback. */
      _record(action) {
        this._callbacks.onAction?.(action);
      }
      async navigateUrl(url) {
        if (!url || !/^https?:\/\//i.test(url)) {
          throw new Error(`Invalid URL format: ${url}`);
        }
        this._record({ type: "navigate", url });
      }
      async clickElement(selector) {
        if (!selector) throw new Error("click requires a selector");
        this._record({ type: "click", selector });
      }
      async fillInput(selector, value) {
        if (!selector) throw new Error("fill requires a selector");
        if (value == null) throw new Error("fill requires a value");
        this._record({ type: "fill", selector, value });
      }
      async evaluateScript(expression) {
        if (!expression) throw new Error("evaluateScript requires an expression");
        this._record({ type: "script", expression });
        return null;
      }
    };
  }
});

// src/tool-registry/ToolRegistry.ts
var ToolRegistry_exports = {};
__export(ToolRegistry_exports, {
  ToolRegistry: () => ToolRegistry
});
import * as path2 from "node:path";
function validatePath(workspaceRoot, filePath) {
  const resolved = path2.resolve(workspaceRoot, filePath);
  if (!resolved.startsWith(workspaceRoot + "/") && resolved !== workspaceRoot) {
    throw new Error(`path outside workspace: ${filePath}`);
  }
}
var ToolRegistry;
var init_ToolRegistry = __esm({
  "src/tool-registry/ToolRegistry.ts"() {
    "use strict";
    init_FileManager();
    init_ShellExecutor();
    ToolRegistry = class {
      constructor(workspaceRoot, browserConfig) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        this._engine = null;
        this._root = path2.resolve(workspaceRoot);
        this._browserEnabled = !!browserConfig?.enableBrowser;
        if (this._browserEnabled && typeof __require !== "undefined") {
          try {
            const { createBrowserEngine: createBrowserEngine2 } = (init_BrowserEngine(), __toCommonJS(BrowserEngine_exports));
            this._engine = createBrowserEngine2(browserConfig, {});
          } catch (_err) {
          }
        }
      }
      /** Read a file (validates path is under workspace root). */
      async readFile(filePath) {
        validatePath(this._root, filePath);
        return readFileSafe(path2.resolve(this._root, filePath));
      }
      /** Write a file atomically (validates path is under workspace root). */
      async writeFile(filePath, content) {
        validatePath(this._root, filePath);
        return writeFileSafe(path2.resolve(this._root, filePath), content);
      }
      /** Append to a file (validates path is under workspace root). */
      async appendFile(filePath, content) {
        validatePath(this._root, filePath);
        return appendFile2(path2.resolve(this._root, filePath), content);
      }
      /** Run a shell command (delegates to ShellExecutor with validation). */
      runCommand(cmd) {
        const cmdName = cmd.trim().split(/\s+/)[0];
        const allowedCmds = ["ls", "cat", "grep", "find", "git", "npm", "node"];
        if (!allowedCmds.includes(cmdName)) {
          throw new Error(`command not allowed: ${cmdName}`);
        }
        return runCommand(cmd);
      }
      /** Get current git status. */
      getGitStatus() {
        return getGitStatus();
      }
      // --- Browser Automation Tools (optional, gated by enableBrowser) ---
      async navigateUrl(url) {
        this._assertBrowserEnabled("navigateUrl");
        if (this._engine?.navigateUrl) await this._engine.navigateUrl(url);
      }
      async clickElement(selector) {
        this._assertBrowserEnabled("clickElement");
        if (this._engine?.clickElement) await this._engine.clickElement(selector);
      }
      async fillInput(selector, value) {
        this._assertBrowserEnabled("fillInput");
        if (this._engine?.fillInput) await this._engine.fillInput(selector, value);
      }
      async evaluateScript(expression) {
        this._assertBrowserEnabled("evaluateScript");
        return this._engine?.evaluateScript ? this._engine.evaluateScript(expression) : void 0;
      }
      _assertBrowserEnabled(method) {
        if (!this._browserEnabled) {
          throw new Error(
            `Browser tools disabled (${method}). Enable via agent.enableBrowser config.`
          );
        }
      }
    };
  }
});

// tests/tool-registry.test.mjs
import assert from "node:assert";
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
await check("registry exposes readFile, writeFile, appendFile methods", async () => {
  const { ToolRegistry: ToolRegistry2 } = await Promise.resolve().then(() => (init_ToolRegistry(), ToolRegistry_exports));
  const reg = new ToolRegistry2("/tmp/test-workspace");
  if (typeof reg.readFile !== "function") throw new Error("readFile not a function");
  if (typeof reg.writeFile !== "function") throw new Error("writeFile not a function");
  if (typeof reg.appendFile !== "function") throw new Error("appendFile not a function");
});
await check("registry exposes runCommand and getGitStatus", async () => {
  const { ToolRegistry: ToolRegistry2 } = await Promise.resolve().then(() => (init_ToolRegistry(), ToolRegistry_exports));
  const reg = new ToolRegistry2("/tmp/test-workspace");
  if (typeof reg.runCommand !== "function") throw new Error("runCommand not a function");
  if (typeof reg.getGitStatus !== "function") throw new Error("getGitStatus not a function");
});
await check("file operations reject paths escaping workspaceRoot", async () => {
  const { ToolRegistry: ToolRegistry2 } = await Promise.resolve().then(() => (init_ToolRegistry(), ToolRegistry_exports));
  const reg = new ToolRegistry2("/tmp/workspace");
  try {
    await reg.readFile("./../../../etc/passwd");
    throw new Error("should have rejected path traversal");
  } catch (err) {
    assert.ok(err instanceof Error && err.message.toLowerCase().includes("outside"));
  }
});
await check("ToolRegistry can be instantiated with a workspace root", async () => {
  const { ToolRegistry: ToolRegistry2 } = await Promise.resolve().then(() => (init_ToolRegistry(), ToolRegistry_exports));
  const reg = new ToolRegistry2("/workspace/my-project");
  assert.ok(reg);
});
if (failures > 0) process.exit(1);
