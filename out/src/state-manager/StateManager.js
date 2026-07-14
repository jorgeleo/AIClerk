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
exports.StateManager = void 0;
exports.loadPlan = loadPlan;
exports.savePlan = savePlan;
exports.loadCheckpoint = loadCheckpoint;
exports.saveCheckpoint = saveCheckpoint;
const path = __importStar(require("node:path"));
const FileManager_1 = require("./FileManager");
const PlanModel_1 = require("./PlanModel");
const PLAN_FILE = 'agent-plan.json';
const CP_FILE = 'agent-checkpoint.json';
/** Load a plan JSON file from disk. */
function loadPlan(dir) {
    const filePath = path.join(dir, PLAN_FILE);
    try {
        return (0, PlanModel_1.createPlanFromJson)((0, FileManager_1.readFile)(filePath));
    }
    catch (_err) {
        return null;
    }
}
/** Write a plan to disk. */
function savePlan(dir, plan) {
    const filePath = path.join(dir, PLAN_FILE);
    (0, FileManager_1.writeFile)(filePath, JSON.stringify(plan, null, 2));
}
/** Load a checkpoint from disk. */
function loadCheckpoint(dir) {
    const filePath = path.join(dir, CP_FILE);
    try {
        return JSON.parse((0, FileManager_1.readFile)(filePath));
    }
    catch (_err) {
        return null;
    }
}
/** Write a checkpoint to disk. */
function saveCheckpoint(dir, data) {
    const filePath = path.join(dir, CP_FILE);
    (0, FileManager_1.writeFile)(filePath, JSON.stringify(data, null, 2));
}
/** Class wrapper matching the design doc API surface. */
class StateManager {
    constructor(_dir) {
        this._dir = _dir;
    }
    get planPath() { return path.join(this._dir, PLAN_FILE); }
    get checkpointPath() { return path.join(this._dir, CP_FILE); }
    loadPlan() { return loadPlan(this._dir); }
    savePlan(plan) { savePlan(this._dir, plan); }
    loadCheckpoint() { return loadCheckpoint(this._dir); }
    saveCheckpoint(data) { saveCheckpoint(this._dir, data); }
    getDir() { return this._dir; }
}
exports.StateManager = StateManager;
//# sourceMappingURL=StateManager.js.map