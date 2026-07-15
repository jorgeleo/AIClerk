export interface CheckpointArtifact {
  index: number;
  artifactPath: string;
}

export interface CheckpointData {
  planId: string;
  stepIndex: number;
  stateSnapshot?: string;
  stateHash?: string;
  activeContext?: ActiveContext;
  history: CheckpointArtifact[];
}

interface ActiveContext {
  currentStepDescription: string;
  recentArtifactsHash: string;
}

/** Create a checkpoint at a given step. */
export function createCheckpoint(planId: string, stepIndex: number) {
  return new Checkpoint(planId, stepIndex);
}

export class Checkpoint implements CheckpointData {
  planId: string;
  stepIndex: number;
  stateSnapshot?: string;
  stateHash?: string;
  history: CheckpointArtifact[] = [];

  constructor(planId: string, stepIndex: number) {
    this.planId = planId;
    this.stepIndex = stepIndex;
  }

  /** Serialize the checkpoint to a JSON-compatible object. */
  toJSON(): object {
    return {
      planId: this.planId,
      stepIndex: this.stepIndex,
      history: this.history,
      stateSnapshot: this.stateSnapshot,
      stateHash: this.stateHash,
    };
  }

  /** Deserialize from JSON string. */
  static fromJSON(json: string): Checkpoint {
    const data = JSON.parse(json);
    return new Checkpoint(data.planId, data.stepIndex);
  }
}
