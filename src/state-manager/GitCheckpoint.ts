// Task 14 (Session 8) — Git-based checkpoint recovery helpers.
import * as fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

/** Check whether `dir` contains a `.git` subdirectory. */
export function hasGitRepo(dir: string): boolean {
  try {
    return fs.statSync(dir + '/.git').isDirectory();
  } catch (_e) {
    return false;
  }
}

/**
 * Return commit hashes that modified `fileRelPath`, newest-first.
 */
export async function listCommits(
  repoPath: string,
  fileRelPath: string,
): Promise<string[]> {
  try {
    const { stdout } = await exec('git', [
      'log', '--follow', '--pretty=format:%H', '--', fileRelPath,
    ], { cwd: repoPath, timeout: 5_000 });

    return stdout.split('\n').filter(Boolean);
  } catch (_e) {
    // git may not be installed or repo has no commits.
    return [];
  }
}

/** Read the blob content at `commitHash` for `fileRelPath`. */
export async function getBlobContent(
  repoPath: string,
  commitHash: string,
  fileRelPath: string,
): Promise<string | null> {
  try {
    const { stdout } = await exec('git', ['show', `${commitHash}:${fileRelPath}`], {
      cwd: repoPath,
      timeout: 5_000,
    });
    return stdout;
  } catch (_e) {
    // file didn't exist at that commit.
    return null;
  }
}

/** Attempt to recover plan + checkpoint from git history. */
interface RecoveryResult {
  success: boolean;
  reason?: string;
  planContent?: string;
  checkpointContent?: string;
}

const PLAN_FILE = 'agent-plan.json';
const CHECKPOINT_FILE = 'agent-checkpoint.json';

export async function restoreCheckpoint(
  dir: string,
  planFile: string = PLAN_FILE,
  checkpointFile: string = CHECKPOINT_FILE,
): Promise<RecoveryResult | null> {
  const commits = await listCommits(dir, planFile);

  // Walk newest → oldest; first valid parse wins.
  for (const commit of commits) {
    try {
      const planContent = await getBlobContent(dir, commit, planFile);
      if (!planContent) continue;

      // Validate JSON.
      JSON.parse(planContent);

      let checkpointContent: string | undefined;
      try {
        checkpointContent = (await getBlobContent(dir, commit, checkpointFile)) ?? undefined;
      } catch { /* checkpoint may not exist in that commit — fine. */ }

      return { success: true, planContent, checkpointContent };
    } catch (_e) {
      // Try next commit.
    }
  }

  // No recoverable content in git history.
  return null;
}
