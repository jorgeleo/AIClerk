// Session 2 — Task 1.3: Tests for Checkpoint Model (written before implementation)
import { run } from './test-runner';
import { createCheckpoint, Checkpoint } from '../src/state-manager/CheckpointModel';

run('createCheckpoint creates a checkpoint with required fields', () => {
  const cp = createCheckpoint('plan-123', 4);

  if (!cp.planId) throw new Error('planId must be set');
  if (cp.stepIndex !== 4)
    throw new Error(`expected stepIndex=4, got ${cp.stepIndex}`);
});

run('checkpoint toJSON() returns serializable object', () => {
  const cp = createCheckpoint('plan-123', 4);
  const json = JSON.stringify(cp.toJSON());

  if (!json.includes('plan-123')) throw new Error('JSON missing planId');
});

run('checkpoint fromJSON() reconstructs the original checkpoint', () => {
  const original = createCheckpoint('plan-abc', 7);
  const json = JSON.stringify(original.toJSON());
  const restored: Checkpoint = Checkpoint.fromJSON(json);

  if (restored.planId !== 'plan-abc') throw new Error('planId mismatch');
  if (restored.stepIndex !== 7) throw new Error('stepIndex mismatch');
});

run('checkpoint history array is empty on creation', () => {
  const cp = createCheckpoint('p1', 0);
  if (!Array.isArray(cp.history)) throw new Error('history must be an array');
  if (cp.history.length !== 0)
    throw new Error(`expected empty history, got ${cp.history.length}`);
});
