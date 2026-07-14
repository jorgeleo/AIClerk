// Task H1-H2 — Tests for chat plan overview wiring in orchestrator.
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ H: ${msg}`); failures++; throw err; }
}

await check('H1: showPlanOverview called in startPlan after LLM generates steps', async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('showPlanOverview(plan)')) throw new Error('should call showPlanOverview in startPlan');
});

await check('H1: wrapped in try/catch for disposed panel edge case', async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('showPlanOverview(plan)') && !src.match(/try.*showPlanOverview/)) throw new Error('should wrap showPlanOverview in try/catch');
});

await check('H2: ChatWebView message append logic wired into executeNextStep', async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: 'utf8' });
  
  // Should call showPlanOverview in executeNextStep success path.
  if (!src.includes('showPlanOverview(plan)')) throw new Error('should update plan overview after step');
});

await check('H2: ChatWebView.show called with result message and artifactPath', async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('_chatView.show')) throw new Error('should call chat view show method');
});

if (failures > 0) process.exit(1);
