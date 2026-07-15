import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import * as crypto from 'node:crypto';
import { readFile, writeFile } from './FileManager';
import { createPlanFromJson, type Plan } from './PlanModel';
import { CheckpointData } from './CheckpointModel';
import { ensureArtifactsDir } from '../config/Artifacts';
import { restoreCheckpoint as gitRestore, hasGitRepo } from './GitCheckpoint';

const PLAN_FILE = 'agent-plan.json';
const CP_FILE = 'agent-checkpoint.json';

/** Ensure directory and write file; retries once after 50ms delay on failure. */
function saveWithRetry(dir: string, primary: string, content: string): void {
  try { ensureArtifactsDir(dir); } catch (_err) { /* best-effort */ }

  try {
    writeFile(primary, content);
    return; // Success on first attempt.
  } catch (_err1) { /* fallback path below */ }

  setTimeout(() => {
    const backup = primary.replace('.json', '-backup.json');
    try { writeFile(backup, content); } catch (_err2) { console.warn('[AIClerk] both savePlan paths failed'); }
  }, 50);
}

/** Load a plan JSON file from disk. */
function loadPlan(dir: string): Plan | null {
  const filePath = path.join(dir, PLAN_FILE);
  try { return createPlanFromJson(readFile(filePath)); } catch (_err) { return null; }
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
  try { return JSON.parse(readFile(filePath)); } catch (_err) { return null; }
}

/** Write a checkpoint to disk (with retry logic — I2). Computes stateHash from snapshot. */
export function saveCheckpoint(dir: string, data: CheckpointData): void {
  const payload = { ...data };
  if (payload.stateSnapshot) {
    payload.stateHash = crypto.createHash('sha256').update(payload.stateSnapshot).digest('hex');
  }
  const content = JSON.stringify(payload, null, 2);
  const primary = path.join(dir, CP_FILE);
  saveWithRetry(dir, primary, content);
}

// Re-export for direct use in tests.
export { loadPlan, loadCheckpoint };

/** Write an artifact file for a step in a plan. */
export async function writeArtifact(
  workspaceDir: string,
  planId: string,
  stepIndex: number,
  content: string,
): Promise<void> {
  const artifactsDir = path.join(workspaceDir, 'artifacts');
  await fs.mkdir(artifactsDir, { recursive: true });
  const fileName = `step_${planId}_${stepIndex}.txt`;
  await writeFile(path.join(artifactsDir, fileName), content);
}

/** Class wrapper matching the design doc API surface. */
export class StateManager {
  constructor(private _dir: string) {}

  /** Return the workspace directory that backs this StateManager instance. */
  getDir(): string { return this._dir; }

  get planPath() { return path.join(this._dir, PLAN_FILE); }
  get checkpointPath() { return path.join(this._dir, CP_FILE); }

  loadPlan(): Plan | null { return loadPlan(this._dir); }
  savePlan(dir: string, plan: Plan): void { savePlan(dir, plan); }
  loadCheckpoint() { return loadCheckpoint(this._dir); }
  saveCheckpoint(dir: string, data: CheckpointData): void { saveCheckpoint(dir, data); }

  /** Recover from git history when local files are corrupted or missing. */
  async recoverFromGit(): Promise<Plan | null> {
    if (!hasGitRepo(this._dir)) return null;
    const result = await gitRestore(this._dir, PLAN_FILE, CP_FILE);
    if (result) {
      try { return createPlanFromJson(result.planContent!); } catch { /* corrupted — best-effort. */ }
    }
    return null;
  }

  /** Check whether this StateManager's directory is a git repo. */
  hasGitRepo(): boolean { return hasGitRepo(this._dir); }
}
