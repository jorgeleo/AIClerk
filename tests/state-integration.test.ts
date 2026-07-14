// Session 3 — Task 2.3: Integration test for State round-trip
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { run } from './test-runner';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'state-integration-'));

function cleanup() {
  try { fs.rmSync(tmpDir, { recursive: true }); } catch {}
}

run('StateManager round-trips a plan and checkpoint end-to-end', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const sm = require('../src/state-manager/StateManager');

  // Create a plan.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const planMod = require('../src/state-manager/PlanModel');
  const plan = planMod.createPlan('integration-plan', 'Test task');
  plan.steps.push({ index: 0, type: 'plan', description: 'step one', status: 'done' });

  // Save both to disk. (I2: sync with fire-and-forget retry.)
  sm.savePlan(tmpDir, plan);
  sm.saveCheckpoint(tmpDir, { planId: 'integration-plan', stepIndex: 1 } as any);

  // Load them back.
  const loadedPlan = sm.loadPlan(tmpDir);
  const loadedCp = sm.loadCheckpoint(tmpDir) as Record<string, unknown>;

  if (!loadedPlan) throw new Error('plan was not loaded');
  if (loadedPlan.id !== 'integration-plan') throw new Error('id mismatch after load');
  if ((loadedCp as Record<string, number>).stepIndex !== 1) {
    throw new Error(`expected stepIndex=1, got ${JSON.stringify(loadedCp)}`);
  }

  // Verify files exist on disk.
  const planFile = path.join(tmpDir, 'agent-plan.json');
  if (!fs.existsSync(planFile)) throw new Error('plan file missing from disk');

  const cpFile = path.join(tmpDir, 'agent-checkpoint.json');
  if (!fs.existsSync(cpFile)) throw new Error('checkpoint file missing from disk');
});

cleanup();
