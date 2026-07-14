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
exports.runCommand = runCommand;
exports.getGitStatus = getGitStatus;
// Task A1: ShellExecutor — runs shell commands safely
const node_child_process_1 = require("node:child_process");
const util = __importStar(require("node:util"));
const execFileAsync = util.promisify(node_child_process_1.execFile);
/** Dangerous patterns that could allow command injection. */
function isDangerousCommand(cmd) {
    const badPatterns = [';', '&&', '||', '`', '$(', '|'];
    return badPatterns.some((p) => cmd.includes(p));
}
/** Execute a shell command and capture stdout + stderr. */
async function runCommand(command) {
    if (isDangerousCommand(command)) {
        throw new Error('rejected dangerous command');
    }
    const [cmd, ...args] = command.split(/\s+/);
    try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { stdout, stderr } = await execFileAsync(cmd, args, { maxBuffer: 1024 * 512 });
        return { exitCode: 0, stdout, stderr };
    }
    catch (err) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const e = err;
        return { exitCode: e.code ?? 1, stdout: '', stderr: e.stderr || e.message };
    }
}
/** Run git status in the current directory. */
async function getGitStatus() {
    try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { stdout } = await execFileAsync('git', ['status', '--porcelain']);
        return (stdout ?? '').trim();
    }
    catch (_err) {
        return ''; // not in a git repo, or error — safe to ignore locally
    }
}
//# sourceMappingURL=ShellExecutor.js.map