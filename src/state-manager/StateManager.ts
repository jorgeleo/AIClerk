import * as path from 'node:path';
import { readFile, writeFile } from './FileManager';
import { createPlanFromJson, type Plan } from './PlanModel';
import { CheckpointData } from './CheckpointModel';
import { ensureArtifactsDir } from '../config/Artifacts';

const PLAN_FILE = 'agent-plan.json';
const CP_FILE = 'agent-checkpoint.json';

/** Ensure directory and write file; retries once after 50ms delay on failure. */
function saveWithRetry(dir: string, primary: string, content: string): void {
  // I3: ensure artifacts directory exists.
  try { ensureArtifactsDir(dir); } catch (_err) { /* best-effort */ }

  try {
    writeFile(primary, content);
    return; // Success on first attempt.
  } catch (_err1) { /* fallback path below */ }

  // One retry after short delay (I2 — fire-and-forget to keep sync API).
  setTimeout(() => {
    const backup = primary.replace('.json', '-backup.json');
    try { writeFile(backup, content); } catch (_err2) { console.warn('[AIClerk] both savePlan paths failed'); }
  }, 50);
}

/** Load a plan JSON file from disk. */
function loadPlan(dir: string): Plan | null {
  const filePath = path.join(dir, PLAN_FILE);
  try {
    return createPlanFromJson(readFile(filePath));
  } catch (_err) {
    return null;
  }
}

/** Write a plan to disk (with retry logic — I2). */
export function savePlan(dir: string, plan: Plan): void {
  const content = JSON.stringify(plan, null, 2);
  const primary = path.join(dir, PLAN_FILE);
  saveWithRetry(dir, primary, content);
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

/** Write a checkpoint to disk (with retry logic — I2). */
export function saveCheckpoint(dir: string, data: CheckpointData): void {
  const content = JSON.stringify(data, null, 2);
  const primary = path.join(dir, CP_FILE);
  saveWithRetry(dir, primary, content);
}

// Re-export for direct use in tests.
export { loadPlan, loadCheckpoint };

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
