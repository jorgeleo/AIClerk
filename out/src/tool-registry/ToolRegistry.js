"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ToolRegistry = void 0;
// Task A3: ToolRegistry — facade combining file ops + shell commands + browser
const path = __importStar(require("node:path"));
const FileManager_js_1 = require("./FileManager.js");
const ShellExecutor_js_1 = require("./ShellExecutor.js");
const HashlineEngine_js_1 = require("../hashline/HashlineEngine.js");
const AstEditEngine_js_1 = require("../ast-edit/AstEditEngine.js");
/** Validate that a file path stays under the workspace root. */
function validatePath(workspaceRoot, filePath) {
    const resolved = path.resolve(workspaceRoot, filePath);
    if (!resolved.startsWith(workspaceRoot + '/') && resolved !== workspaceRoot) {
        throw new Error(`path outside workspace: ${filePath}`);
    }
}
function hashMismatch(filePath, expected, actual) {
    return `Edit failed for ${filePath}: content hash mismatch\n`
        + `Expected: ${expected}  Got: ${actual}\n`
        + 'Please re-read the file using `read` before editing.';
}
class ToolRegistry {
    constructor(workspaceRoot, browserConfig) {
        this._snapshotStore = new HashlineEngine_js_1.SnapshotStore();
        this._hashlinePaths = new Map();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        this._engine = null;
        this._root = path.resolve(workspaceRoot);
        this._browserEnabled = !!browserConfig?.enableBrowser;
        this._hashlineEnabled = !!browserConfig?.enableHashline;
        if (this._browserEnabled && typeof require !== 'undefined') {
            try {
                // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
                const { createBrowserEngine } = require('./BrowserEngine');
                this._engine = createBrowserEngine(browserConfig, {});
            }
            catch (_err) { /* BrowserEngine not available — fall through to stub. */ }
        }
    }
    /** Read a file (validates path is under workspace root). */
    async readFile(filePath) {
        validatePath(this._root, filePath);
        const text = await (0, FileManager_js_1.readFileSafe)(path.resolve(this._root, filePath));
        if (!this._hashlineEnabled)
            return text;
        this._snapshotStore.record(filePath, text);
        this._rememberHashlinePath(filePath);
        return (0, HashlineEngine_js_1.formatReadOutput)(filePath, text, this._root);
    }
    /** Write a file atomically (validates path is under workspace root). */
    async writeFile(filePath, content) {
        validatePath(this._root, filePath);
        return (0, FileManager_js_1.writeFileSafe)(path.resolve(this._root, filePath), content);
    }
    /** Validate and apply one or more hashline edit sections. */
    async applyHashedEdit(patchContent) {
        if (!this._hashlineEnabled)
            throw new Error('Hashline mode is not enabled');
        const sections = (0, HashlineEngine_js_1.parseEditBody)((0, HashlineEngine_js_1.parseEditContent)(patchContent));
        if (sections.length === 0)
            return 'Edit failed: no hashline sections found.';
        const writes = [];
        for (const section of sections) {
            const prepared = await this._prepareHashedEdit(section);
            if (typeof prepared === 'string')
                return prepared;
            writes.push(prepared);
        }
        for (const write of writes)
            await this._commitHashedEdit(write);
        return writes.some((write) => write.recovered)
            ? 'Edit applied successfully (recovered from stale anchor).'
            : 'Edit applied successfully.';
    }
    async _prepareHashedEdit(section) {
        const filePath = this._resolveHashlinePath(section);
        if (!filePath)
            return `Edit failed for ${section.filePath}: path is ambiguous.`;
        validatePath(this._root, filePath);
        const current = await (0, FileManager_js_1.readFileSafe)(path.resolve(this._root, filePath));
        const actualHash = (0, HashlineEngine_js_1.computeFileHash)(current);
        if (section.operations.length === 0)
            return `Edit failed for ${filePath}: no valid commands.`;
        if (actualHash === section.fileHash) {
            return this._makeWrite(filePath, current, section.operations, false);
        }
        const snapshot = this._snapshotStore.byHash(filePath, section.fileHash);
        if (!snapshot)
            return hashMismatch(filePath, section.fileHash, actualHash);
        const recovery = (0, HashlineEngine_js_1.mapEditsOntoLive)(snapshot.text, current, section.operations);
        if (!recovery.success)
            return hashMismatch(filePath, section.fileHash, actualHash);
        return this._makeWrite(filePath, current, recovery.newEdits, true);
    }
    _rememberHashlinePath(filePath) {
        const display = path.basename(filePath);
        const paths = this._hashlinePaths.get(display) ?? new Set();
        paths.add(filePath);
        this._hashlinePaths.set(display, paths);
    }
    _resolveHashlinePath(section) {
        const paths = this._hashlinePaths.get(section.filePath);
        if (!paths)
            return section.filePath;
        const matches = [...paths].filter((filePath) => this._snapshotStore.byHash(filePath, section.fileHash) !== null);
        return matches.length === 1 ? matches[0] : null;
    }
    _makeWrite(filePath, current, operations, recovered) {
        return { filePath, content: (0, HashlineEngine_js_1.applyEdits)(current, operations), recovered };
    }
    async _commitHashedEdit(write) {
        await (0, FileManager_js_1.writeFileSafe)(path.resolve(this._root, write.filePath), write.content);
        this._snapshotStore.record(write.filePath, write.content);
    }
    /** Append to a file (validates path is under workspace root). */
    async appendFile(filePath, content) {
        validatePath(this._root, filePath);
        return (0, FileManager_js_1.appendFile)(path.resolve(this._root, filePath), content);
    }
    /** Run a shell command (delegates to ShellExecutor with validation). */
    runCommand(cmd) {
        const cmdName = cmd.trim().split(/\s+/)[0];
        const allowedCmds = ['ls', 'cat', 'grep', 'find', 'git', 'npm', 'node'];
        if (!allowedCmds.includes(cmdName)) {
            throw new Error(`command not allowed: ${cmdName}`);
        }
        return (0, ShellExecutor_js_1.runCommand)(cmd);
    }
    /** Get current git status. */
    getGitStatus() {
        return (0, ShellExecutor_js_1.getGitStatus)();
    }
    /** Preview structural edits by default; files change only with apply=true. */
    async astEdit(input) {
        const engine = new AstEditEngine_js_1.AstEditEngine(this._root);
        const result = await engine.astEdit(input.ops, input.paths, input);
        return formatAstEditResult(result);
    }
    // --- Browser Automation Tools (optional, gated by enableBrowser) ---
    async navigateUrl(url) {
        this._assertBrowserEnabled('navigateUrl');
        if (this._engine?.navigateUrl)
            await this._engine.navigateUrl(url);
    }
    async clickElement(selector) {
        this._assertBrowserEnabled('clickElement');
        if (this._engine?.clickElement)
            await this._engine.clickElement(selector);
    }
    async fillInput(selector, value) {
        this._assertBrowserEnabled('fillInput');
        if (this._engine?.fillInput)
            await this._engine.fillInput(selector, value);
    }
    async evaluateScript(expression) {
        this._assertBrowserEnabled('evaluateScript');
        return this._engine?.evaluateScript ? this._engine.evaluateScript(expression) : undefined;
    }
    _assertBrowserEnabled(method) {
        if (!this._browserEnabled) {
            throw new Error(`Browser tools disabled (${method}). Enable via agent.enableBrowser config.`);
        }
    }
}
exports.ToolRegistry = ToolRegistry;
function formatAstEditResult(result) {
    const action = result.applied ? 'Applied' : 'Preview';
    const summary = `${action}: ${plural(result.totalReplacements, 'replacement')}`
        + ` in ${plural(result.filesTouched, 'file')}.`;
    const changes = result.changes.map(formatAstEditChange);
    const errors = result.parseErrors.map((error) => `Parse issue: ${error.path} — ${error.message}`);
    return [summary, ...changes, ...errors].join('\n');
}
function formatAstEditChange(change) {
    return `${change.path}:${change.line}:${change.column}`
        + `\n- ${oneLine(change.before)}\n+ ${oneLine(change.after)}`;
}
function oneLine(text) {
    return text.split(/\r?\n/, 1)[0].slice(0, 120);
}
function plural(count, noun) {
    return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
//# sourceMappingURL=ToolRegistry.js.map