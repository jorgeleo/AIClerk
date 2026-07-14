import * as path from 'node:path';
import { readFile, writeFile } from './FileManager';
import { createPlanFromJson, type Plan } from './PlanModel';
import { CheckpointData } from './CheckpointModel';

const PLAN_FILE = 'agent-plan.json';
const CP_FILE = 'agent-checkpoint.json';

/** Load a plan JSON file from disk. */
function loadPlan(dir: string): Plan | null {
  const filePath = path.join(dir, PLAN_FILE);
  try {
    return createPlanFromJson(readFile(filePath));
  } catch (_err) {
    return null;
  }
}

/** Write a plan to disk. */
function savePlan(dir: string, plan: Plan): void {
  const filePath = path.join(dir, PLAN_FILE);
  writeFile(filePath, JSON.stringify(plan, null, 2));
}

/** Load a checkpoint from disk. */
function loadCheckpoint(dir: string) {
  const filePath = path.join(dir, CP_FILE);
  try {
    return JSON.parse(readFile(filePath));
  } catch (_err) {
    return null;
  }
}

/** Write a checkpoint to disk. */
function saveCheckpoint(dir: string, data: CheckpointData): void {
  const filePath = path.join(dir, CP_FILE);
  writeFile(filePath, JSON.stringify(data, null, 2));
}

// Re-export functions for direct use in tests (Session 3 Task 2.1 / 2.3).
export { loadPlan, savePlan, loadCheckpoint, saveCheckpoint };

/** Class wrapper matching the design doc API surface. */
export class StateManager {
  constructor(private _dir: string) {}

  get planPath() { return path.join(this._dir, PLAN_FILE); }
  get checkpointPath() { return path.join(this._dir, CP_FILE); }

  loadPlan(): Plan | null { return loadPlan(this._dir); }
  savePlan(plan: Plan): void { savePlan(this._dir, plan); }
  loadCheckpoint() { return loadCheckpoint(this._dir); }
  saveCheckpoint(data: CheckpointData): void { saveCheckpoint(this._dir, data); }

  getDir(): string { return this._dir; }
}
