// Task A1: ShellExecutor — runs shell commands safely
import { execFile } from 'node:child_process';
import * as util from 'node:util';

const execFileAsync = util.promisify(execFile);

/** Dangerous patterns that could allow command injection. */
function isDangerousCommand(cmd: string): boolean {
  const badPatterns = [';', '&&', '||', '`', '$(', '|'];
  return badPatterns.some((p) => cmd.includes(p));
}

/** Execute a shell command and capture stdout + stderr. */
export async function runCommand(command: string): Promise<RunResult> {
  if (isDangerousCommand(command)) {
    throw new Error('rejected dangerous command');
  }
  const [cmd, ...args] = command.split(/\s+/);
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { stdout, stderr } = await execFileAsync(cmd as any, args, { maxBuffer: 1024 * 512 });
    return { exitCode: 0, stdout, stderr };
  } catch (err) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const e = err as any;
    return { exitCode: e.code ?? 1, stdout: '', stderr: e.stderr || e.message };
  }
}

/** Run git status in the current directory. */
export async function getGitStatus(): Promise<string> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { stdout } = await execFileAsync('git', ['status', '--porcelain'] as any[]);
    return (stdout ?? '').trim();
  } catch (_err) {
    return ''; // not in a git repo, or error — safe to ignore locally
  }
}

/** Result of running a command. */
export interface RunResult { exitCode: number; stdout: string; stderr: string; }
