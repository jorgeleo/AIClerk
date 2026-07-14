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
// Task A3: ToolRegistry — facade combining file ops + shell commands
const path = __importStar(require("node:path"));
const FileManager_js_1 = require("./FileManager.js");
const ShellExecutor_js_1 = require("./ShellExecutor.js");
/** Validate that a file path stays under the workspace root. */
function validatePath(workspaceRoot, filePath) {
    const resolved = path.resolve(workspaceRoot, filePath);
    if (!resolved.startsWith(workspaceRoot + '/') && resolved !== workspaceRoot) {
        throw new Error(`path outside workspace: ${filePath}`);
    }
}
class ToolRegistry {
    constructor(workspaceRoot, browserConfig) {
        this._root = path.resolve(workspaceRoot);
        this._browserEnabled = !!browserConfig?.enableBrowser;
    }
    /** Read a file (validates path is under workspace root). */
    async readFile(filePath) {
        validatePath(this._root, filePath);
        return (0, FileManager_js_1.readFileSafe)(path.resolve(this._root, filePath));
    }
    /** Write a file atomically (validates path is under workspace root). */
    async writeFile(filePath, content) {
        validatePath(this._root, filePath);
        return (0, FileManager_js_1.writeFileSafe)(path.resolve(this._root, filePath), content);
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
    // --- Browser Automation Tools (optional, gated by enableBrowser) ---
    async navigateUrl(url) {
        this._assertBrowserEnabled('navigateUrl');
        console.warn('[aiclerk] navigateUrl not yet implemented — placeholder stub');
    }
    async clickElement(selector) {
        this._assertBrowserEnabled('clickElement');
        console.warn('[aiclerk] clickElement not yet implemented — placeholder stub');
    }
    async fillInput(selector, value) {
        this._assertBrowserEnabled('fillInput');
        console.warn('[aiclerk] fillInput not yet implemented — placeholder stub');
    }
    async evaluateScript(expression) {
        this._assertBrowserEnabled('evaluateScript');
        console.warn('[aiclerk] evaluateScript not yet implemented — placeholder stub');
        return undefined;
    }
    _assertBrowserEnabled(method) {
        if (!this._browserEnabled) {
            throw new Error(`Browser tools disabled (${method}). Enable via agent.enableBrowser config.`);
        }
    }
}
exports.ToolRegistry = ToolRegistry;
//# sourceMappingURL=ToolRegistry.js.map