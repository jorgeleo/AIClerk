/** Git-aware helpers for plan execution (Task 4: §10 Future). */
import { execFile } from 'node:child_process';

const BRANCH_PREFIX = 'aiclerk/';

/** Create a git branch named <prefix><planId>; returns the branch name. */
export async function createPlanBranch(planId: string, cwd?: string): Promise<string> {
  const branchName = `${BRANCH_PREFIX}${planId}`;
  try {
    await runGit(cwd || process.cwd(), ['checkout', '-b', branchName]);
    return branchName;
  } catch (_err) {
    // Not a git repo or some other error — silently ignore so plans work outside git.
    console.warn(`[aiclerk] Could not create plan branch for ${planId}: ${_err}`);
    return '';
  }
}

/** Merge the plan branch back to HEAD and delete it (only if no failures occurred). */
export async function mergePlanBranch(branchName: string, cwd?: string): Promise<boolean> {
  if (!branchName) return false;
  try {
    await runGit(cwd || process.cwd(), ['checkout', 'HEAD']);
    await runGit(cwd || process.cwd(), ['merge', '--no-edit', branchName]);
    await runGit(cwd || process.cwd(), ['branch', '-d', branchName]);
    return true;
  } catch (_err) {
    // Merge conflict or similar — leave branch for inspection.
    console.warn(`[aiclerk] Could not merge plan branch ${branchName}: ${_err}`);
    return false;
  }
}

/** Delete a branch without forcing (safe delete). */
export async function deleteBranch(branchName: string, cwd?: string): Promise<void> {
  if (!branchName) return;
  try {
    await runGit(cwd || process.cwd(), ['branch', '-d', branchName]);
  } catch (_err) {
    // Branch may not exist — ignore.
  }
}

function runGit(cwd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd }, (error, stdout, stderr) => {
      if (error) reject(new Error(`git ${args.join(' ')} failed: ${stderr}`));
      else resolve();
    });
  });
}
