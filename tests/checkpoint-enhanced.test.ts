// Task 4 (Session 2) — Tests for enhanced checkpoint model (stateSnapshot + stateHash).
import { run } from './test-runner';
import * as crypto from 'node:crypto';
import { createCheckpoint, type CheckpointData } from '../src/state-manager/CheckpointModel';

run('createCheckpoint returns object with planId and stepIndex', () => {
  const cp = createCheckpoint('plan-abc', 2);
  if (cp.planId !== 'plan-abc') throw new Error('wrong planId');
  if (cp.stepIndex !== 2) throw new Error('wrong stepIndex');
});

run('stateSnapshot and stateHash are set when saving a checkpoint via StateManager', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { saveCheckpoint, loadCheckpoint } = require('../src/state-manager/StateManager');

  // Create a real plan on disk so we can snapshot its state.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiclerk-cp-'));
  try {
    saveCheckpoint(tmpDir, {
      planId: 'plan-x',
      stepIndex: 3,
      history: [],
      stateSnapshot: JSON.stringify({ status: 'executing', currentStepIndex: 3 }),
    } as unknown as CheckpointData);

    const loaded = loadCheckpoint(tmpDir);
    if (!loaded) throw new Error('checkpoint not saved');
    if (typeof loaded.stateSnapshot !== 'string') {
      throw new Error(`stateSnapshot missing or not a string, got ${typeof loaded.stateSnapshot}`);
    }
    // stateHash should be a 64-char hex SHA256.
    const hash = loaded.stateHash as unknown;
    if (typeof hash !== 'string' || hash.length !== 64) {
      throw new Error(`stateHash invalid: ${hash}`);
    }
    // Verify the hash matches what we'd compute from stateSnapshot.
    const expectedHash = crypto.createHash('sha256').update(loaded.stateSnapshot).digest('hex');
    if (expectedHash !== loaded.stateHash) {
      throw new Error(`hash mismatch: ${loaded.stateHash} != ${expectedHash}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true });
  }
});
