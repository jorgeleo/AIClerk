"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Checkpoint = void 0;
exports.createCheckpoint = createCheckpoint;
/** Create a checkpoint at a given step. */
function createCheckpoint(planId, stepIndex) {
    return new Checkpoint(planId, stepIndex);
}
class Checkpoint {
    constructor(planId, stepIndex) {
        this.history = [];
        this.planId = planId;
        this.stepIndex = stepIndex;
    }
    /** Serialize the checkpoint to a JSON-compatible object. */
    toJSON() {
        return {
            planId: this.planId,
            stepIndex: this.stepIndex,
            history: this.history,
            stateSnapshot: this.stateSnapshot,
            stateHash: this.stateHash,
        };
    }
    /** Deserialize from JSON string. */
    static fromJSON(json) {
        const data = JSON.parse(json);
        return new Checkpoint(data.planId, data.stepIndex);
    }
}
exports.Checkpoint = Checkpoint;
//# sourceMappingURL=CheckpointModel.js.map