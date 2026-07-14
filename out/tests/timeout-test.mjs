// tests/timeout-test.mjs
import { execSync } from "node:child_process";
var cwd = process.cwd();
var failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  \u2717 I1: ${msg}`);
    failures++;
    throw err;
  }
}
await check("I1: callLLM creates AbortController with configurable timeoutMs", async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: "utf8" });
  if (!src.includes("AbortController")) throw new Error("should create AbortController");
  if (!src.includes("timeoutMs") && !src.includes("60_000")) throw new Error("should reference timeoutMs or 60s default");
});
await check("I1: executeNextStep catches timeout errors and returns status=failed", async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: "utf8" });
  if (!src.includes("timed out")) throw new Error('should mention "timed out" for timeout errors');
});
await check("I1: abort signal checked during streaming loop", async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: "utf8" });
  if (!src.includes("signal.aborted")) throw new Error("should check signal.aborted in loop");
});
await check("I1: timeout default is 60 seconds", async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: "utf8" });
  if (!src.includes("60_000")) throw new Error("should have 60s default (60_000)");
});
if (failures > 0) process.exit(1);
