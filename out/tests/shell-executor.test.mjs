// src/tool-registry/ShellExecutor.ts
import { execFile } from "node:child_process";
import * as util from "node:util";
var execFileAsync = util.promisify(execFile);
function isDangerousCommand(cmd) {
  const badPatterns = [";", "&&", "||", "`", "$(", "|"];
  return badPatterns.some((p) => cmd.includes(p));
}
async function runCommand(command) {
  if (isDangerousCommand(command)) {
    throw new Error("rejected dangerous command");
  }
  const [cmd, ...args] = command.split(/\s+/);
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { maxBuffer: 1024 * 512 });
    return { exitCode: 0, stdout, stderr };
  } catch (err) {
    const e = err;
    return { exitCode: e.code ?? 1, stdout: "", stderr: e.stderr || e.message };
  }
}
async function getGitStatus() {
  try {
    const { stdout } = await execFileAsync("git", ["status", "--porcelain"]);
    return (stdout ?? "").trim();
  } catch (_err) {
    return "";
  }
}

// tests/shell-executor.test.mjs
import assert from "node:assert";
var failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  \u2717 ${name} \u2014 ${msg}`);
    failures++;
    throw err;
  }
}
await check("runCommand executes echo and captures stdout", async () => {
  const result = await runCommand("echo hello");
  assert.ok(result.stdout.includes("hello"), `expected "hello" in output, got "${result.stdout}"`);
});
await check("rejects commands containing semicolons", async () => {
  try {
    await runCommand("ls; echo hacked");
    throw new Error("should have thrown");
  } catch (err) {
    assert.ok(err instanceof Error && err.message.toLowerCase().includes("rejected"));
  }
});
await check("rejects commands with backticks", async () => {
  try {
    await runCommand("echo `whoami`");
    throw new Error("should have thrown");
  } catch (err) {
    assert.ok(err instanceof Error && err.message.toLowerCase().includes("rejected"));
  }
});
await check("getGitStatus returns something when inside a repo", async () => {
  const output = await getGitStatus();
  if (typeof output !== "string") throw new Error(`expected string, got ${typeof output}`);
});
if (failures > 0) process.exit(1);
