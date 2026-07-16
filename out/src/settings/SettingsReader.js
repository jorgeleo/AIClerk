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
exports.readAgentConfig = readAgentConfig;
// Read agent configuration from VS Code workspace settings, falling back to defaults.
const vscode = __importStar(require("vscode"));
const AgentConfig_1 = require("../config/AgentConfig");
/** Read agent.* settings from the current workspace and merge with defaults. */
function readAgentConfig() {
    const defaults = (0, AgentConfig_1.createDefaultConfig)();
    try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const section = vscode.workspace.getConfiguration('agent');
        return (0, AgentConfig_1.mergeConfig)(defaults, {
            modelProvider: { baseUrl: section?.get('modelProvider.baseUrl') ?? defaults.modelProvider.baseUrl },
            modelSelection: {
                customCoder: section?.get('modelSelection.customCoder') ?? defaults.modelSelection.customCoder,
                customPlanner: section?.get('modelSelection.customModels.planner'),
                customInline: section?.get('modelSelection.customModels.inline'),
            },
            maxStepsPerPlan: typeof section?.get('maxStepsPerPlan') === 'number' ? Number(section.get('maxStepsPerPlan')) : defaults.maxStepsPerPlan,
            contextWindowTokens: typeof section?.get('contextWindowTokens') === 'number' ? Number(section.get('contextWindowTokens')) : defaults.contextWindowTokens,
            timeoutMs: typeof section?.get('timeoutMs') === 'number' ? Number(section.get('timeoutMs')) : defaults.timeoutMs,
            checkpointInterval: section?.get('checkpointInterval') ?? defaults.checkpointInterval,
            enableBrowser: !!section?.get('enableBrowser'),
            enableHashline: !!section?.get('enableHashline'),
        });
    }
    catch (_err) {
        // Settings unavailable (e.g. during dev/test outside VS Code). Return safe defaults.
        return defaults;
    }
}
//# sourceMappingURL=SettingsReader.js.map