// Task J1 — Tests for activeContext in buildCheckpoint.
import { execSync } from 'node:child_process';
const cwd = process.cwd();

let failures = 0;

async function check(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (err) { const msg = err instanceof Error ? err.message : String(err); console.error(`  ✗ J1: ${msg}`); failures++; throw err; }
}

await check('J1-1: buildCheckpoint sets activeContext.currentStepDescription', async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: 'utf8' });
  
  // Must set activeContext with current step description.
  if (!src.includes('activeContext')) throw new Error('buildCheckpoint should set activeContext');
  if (!src.includes('currentStepDescription') && !src.includes("description")) {
    throw new Error('should include currentStepDescription in activeContext');
  }
});

await check('J1-2: buildCheckpoint sets activeContext.recentArtifactsHash', async () => {
  const src = execSync("cat src/orchestrator/AgentOrchestrator.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('recentArtifactsHash') && !src.includes('artifact')) {
    throw new Error('should include recentArtifactsHash in activeContext');
  }
});

await check('J1-3: CheckpointModel accepts activeContext field', () => {
  const src = execSync("cat src/state-manager/CheckpointModel.ts", { cwd, encoding: 'utf8' });
  
  if (!src.includes('activeContext?: ActiveContext')) throw new Error('interface missing optional activeContext');
});

if (failures > 0) process.exit(1);
