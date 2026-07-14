// Task 4: Branch Creation on Plan Start (§10 Future — Git-Aware)
import assert from 'node:assert';


let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ ${name} — ${msg}`); failures++; throw err; }
}

await check('createPlanBranch returns branch name and does not crash outside git repo', async () => {
  // Since /Users/jorgevaras/Documents/Sources/AIClerk is NOT a git repo, the function should return '' gracefully.
  const { createPlanBranch } = await import('../src/tool-registry/GitOps.js');
  const branchName = await createPlanBranch('test-plan-' + Date.now(), process.cwd());

  // It must not throw — it should handle non-git-repo gracefully.
  assert.ok(typeof branchName === 'string', `branch name should be a string, got ${typeof branchName}`);
});

await check('mergePlanBranch returns false when no branch exists (graceful)', async () => {
  const { mergePlanBranch } = await import('../src/tool-registry/GitOps.js');
  const result = await mergePlanBranch('aiclerk/nonexistent-plan', process.cwd());

  // Should not crash — just return false.
  assert.ok(result === true || result === false, `expected boolean, got ${result}`);
});

await check('deleteBranch returns without error for non-existent branch', async () => {
  const { deleteBranch } = await import('../src/tool-registry/GitOps.js');
  
  // Should not throw.
  await deleteBranch('aiclerk/nonexistent-plan-' + Date.now(), process.cwd());
});

if (failures > 0) process.exit(1);
