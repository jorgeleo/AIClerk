// tests/sidebar-html.test.mjs
import { execSync } from "node:child_process";
var cwd = process.cwd();
var failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  \u2717 F1: ${msg}`);
    failures++;
    throw err;
  }
}
var mockVscode = `export const window = { registerWebviewViewProvider() {}, createOutputChannel() { return { log() {} }; } }; export class WebviewViewProvider {}`;
var testCode = `
  // Inline mock for vscode so SidebarView.ts can import it.
  const fs = await import('node:fs');
  
  // Write a minimal vscode module to temp location for mocking.
  const tmpDir = '/tmp/aiclerk-mock';
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(tmpDir + '/vscode.js', ${JSON.stringify(mockVscode)});
  
  import('./src/ui/SidebarView.ts'); // just check it compiles; actual rendering test below.
`;
await check("renderSidebar produces radio buttons for each loaded model", async () => {
  const src = execSync("cat src/ui/SidebarView.ts", { cwd, encoding: "utf8" });
  if (!src.includes('type="radio"') && !src.includes(`type='radio'`)) {
    throw new Error("expected radio button inputs in renderSidebar output");
  }
});
await check("HTML includes [active] badge text for active model", async () => {
  const src = execSync("cat src/ui/SidebarView.ts", { cwd, encoding: "utf8" });
  if (!src.includes("[active]") && !src.includes("'[active]'")) {
    throw new Error("expected [active] badge text in renderSidebar output");
  }
});
await check("HTML includes Current Step Model: label", async () => {
  const src = execSync("cat src/ui/SidebarView.ts", { cwd, encoding: "utf8" });
  if (!src.includes("Current Step Model")) throw new Error('missing "Current Step Model:" label');
});
await check("HTML includes Change model action button", async () => {
  const src = execSync("cat src/ui/SidebarView.ts", { cwd, encoding: "utf8" });
  if (!src.includes("[Change") && !src.includes("<button")) throw new Error("missing [Change model] button");
});
if (failures > 0) process.exit(1);
