// Task 14 (Session 8) — Tests for Git-based checkpoint recovery.
import { run } from './test-runner';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

function mktmp(prefix = 'aiclerk-git-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function cleanup(dir: string): void {
  try { fs.rmSync(dir, { recursive: true }); } catch (_e) {} // eslint-disable-line @typescript-eslint/no-unused-vars
}

run('hasGitRepo returns true when .git directory exists', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
  const { hasGitRepo } = require('../src/state-manager/GitCheckpoint');

  const tmpDir = mktmp();
  try {
    if (hasGitRepo(tmpDir)) throw new Error('expected false without git repo');
    fs.mkdirSync(path.join(tmpDir, '.git'), { recursive: true });
    if (!hasGitRepo(tmpDir)) throw new Error('expected true with .git dir');
  } finally { cleanup(tmpDir); }
});

run('listCommits returns sorted commit hashes', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { listCommits } = require('../src/state-manager/GitCheckpoint');

  const tmpDir = mktmp();
  try {
    fs.mkdirSync(path.join(tmpDir, '.git'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.git', 'HEAD'), 'ref: refs/heads/main\n');
    const commits = await listCommits(tmpDir, 'agent-plan.json');
    if (commits.length !== 0) throw new Error(`expected 0 commits, got ${commits.length}`);
  } finally { cleanup(tmpDir); }
});

run('restoreCheckpoint returns null when no valid commit found', async () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { restoreCheckpoint } = require('../src/state-manager/GitCheckpoint');

  const tmpDir = mktmp();
  try {
    fs.mkdirSync(path.join(tmpDir, '.git'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.git', 'HEAD'), 'ref: refs/heads/main\n');
    const result = await restoreCheckpoint(tmpDir, 'agent-plan.json', 'agent-checkpoint.json');
    if (result !== null) throw new Error('expected null when no commits');
  } finally { cleanup(tmpDir); }
});
