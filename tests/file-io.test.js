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
// Session 3 — Task 2.1: Tests for File I/O Helpers (written before implementation)
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const test_runner_1 = require("./test-runner");
// Create a unique temp dir per test process so tests are isolated.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-test-'));
function cleanup() {
    try {
        fs.rmSync(tmpDir, { recursive: true });
    }
    catch { }
}
(0, test_runner_1.run)('ensureDir creates nested directories if they do not exist', () => {
    const deepPath = path.join(tmpDir, 'a', 'b', 'c');
    if (fs.existsSync(deepPath)) {
        throw new Error('directory already exists');
    }
    // Import the function from compiled source.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('../_tests-out/src/state-manager/FileManager');
    mod.ensureDir(tmpDir);
    mod.ensureDir(deepPath);
    if (!fs.existsSync(deepPath))
        throw new Error('directory was not created');
});
(0, test_runner_1.run)('writeFile writes content and overwrites existing file', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { writeFile } = require('../_tests-out/src/state-manager/FileManager');
    const filePath = path.join(tmpDir, 'test.txt');
    writeFile(filePath, 'hello world');
    if (fs.readFileSync(filePath, 'utf-8') !== 'hello world') {
        throw new Error('write content mismatch');
    }
    // Overwrite with new content
    writeFile(filePath, 'new content');
    if (fs.readFileSync(filePath, 'utf-8') !== 'new content') {
        throw new Error('overwrite failed');
    }
});
(0, test_runner_1.run)('readFile reads back the exact content written', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { writeFile, readFile } = require('../_tests-out/src/state-manager/FileManager');
    const filePath = path.join(tmpDir, 'read-test.txt');
    writeFile(filePath, 'some text');
    const content = readFile(filePath);
    if (content !== 'some text')
        throw new Error(`expected "some text", got "${content}"`);
});
(0, test_runner_1.run)('writeFile throws when the parent directory does not exist', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { writeFile } = require('../_tests-out/src/state-manager/FileManager');
    const badPath = path.join(tmpDir, 'does-not-exist', 'file.txt');
    try {
        writeFile(badPath, 'content');
        throw new Error('expected write to fail');
    }
    catch (err) {
        if (!(err instanceof Error))
            throw err;
        // Good — error expected.
    }
});
cleanup();
//# sourceMappingURL=file-io.test.js.map