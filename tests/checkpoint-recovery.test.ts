// Task 6 (Session 3) — Tests for checkpoint recovery with stateSnapshot + stateHash.
import { run } from './test-runner';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

run('checkpoint round-trip preserves stateSnapshot and stateHash', () => {
  const { saveCheckpoint, loadCheckpoint } = require('../src/state-manager/StateManager');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiclerk-rt-'));
  try {
    // Save a checkpoint with snapshot.
    const cpData = JSON.stringify({
      planId: 'plan-recovery',
      stepIndex: 2,
      history: [],
      stateSnapshot: JSON.stringify({ status: 'executing', currentStepIndex: 1 }),
    });

    // Write directly to checkpoint file (simulating what StateManager.saveCheckpoint does).
    fs.writeFileSync(path.join(tmpDir, 'agent-checkpoint.json'), cpData);

    // Now save it via StateManager so stateHash gets computed.
    const loadedBefore = JSON.parse(cpData);
    saveCheckpoint(tmpDir, { ...loadedBefore } as any);

    // Load it back — should have both fields set by saveCheckpoint.
    const loaded = loadCheckpoint(tmpDir);
    if (!loaded) throw new Error('checkpoint not saved');
    if (typeof loaded.stateSnapshot !== 'string') {
      throw new Error(`stateSnapshot missing: ${JSON.stringify(loaded.stateSnapshot)}`);
    }
    if (typeof loaded.stateHash !== 'string' || loaded.stateHash.length !== 64) {
      throw new Error(`stateHash invalid: ${loaded.stateHash}`);
    }

    // Verify hash is deterministic — same snapshot should produce same hash.
    const expected = require('crypto').createHash('sha256').update(loaded.stateSnapshot).digest('hex');
    if (expected !== loaded.stateHash) {
      throw new Error(`hash mismatch: ${loaded.stateHash} != ${expected}`);
    }

    // Verify snapshot content is intact.
    const snapObj = JSON.parse(loaded.stateSnapshot);
    if (snapObj.status !== 'executing') throw new Error('snapshot status wrong');
    if (snapObj.currentStepIndex !== 1) throw new Error('snapshot currentStepIndex wrong');

  } finally {
    fs.rmSync(tmpDir, { recursive: true });
  }
});
