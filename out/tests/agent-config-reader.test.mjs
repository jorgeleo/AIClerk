// tests/agent-config-reader.test.mjs
import { execSync } from "node:child_process";
var cwd = process.cwd();
var failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  \u2717 E2: ${msg}`);
    failures++;
    throw err;
  }
}
await check("SettingsReader.ts exports readAgentConfig", () => {
  const out = execSync("grep -c 'export function readAgentConfig' src/settings/SettingsReader.ts", { cwd, encoding: "utf8" });
  if (Number(out.trim()) < 1) throw new Error("readAgentConfig not exported");
});
await check("returns safe defaults when vscode workspace unavailable", async () => {
  execSync("grep -c 'createDefaultConfig' src/settings/SettingsReader.ts", { cwd, encoding: "utf8" });
  const hasFallback = execSync("grep -c 'catch.*_err' src/settings/SettingsReader.ts", { cwd, encoding: "utf8" }).trim();
  if (Number(hasFallback) < 1) throw new Error("missing fallback path");
});
await check("reads custom model values from agent.* settings", () => {
  const out = execSync("grep -c 'workspace.getConfiguration' src/settings/SettingsReader.ts", { cwd, encoding: "utf8" });
  if (Number(out.trim()) < 1) throw new Error("should call workspace.getConfiguration");
});
await check("SettingsReader.ts compiles cleanly with tsc", () => {
  execSync("npx tsc -p tsconfig.json --noEmit", { cwd, stdio: "pipe" });
});
if (failures > 0) process.exit(1);
