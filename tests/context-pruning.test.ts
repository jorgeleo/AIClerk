// Task 15 (Session 8) — Tests for context pruning on long plans.
import { run } from './test-runner';
import * as path from 'node:path';
import { createPlan, type Plan, type PlanStep } from '../src/state-manager/PlanModel';

function makeDoneStep(index: number, description = `step-${index}`, artifactPath?: string): PlanStep {
  return { index, type: 'code-gen', status: 'done' as const, description, artifactPath };
}

run('buildContext includes all completed steps when ≤ maxDetailedSummarySteps', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { buildContext } = require('../src/context-builder/ContextBuilder');

  const p = createPlan('test-plan', 'test task');
  for (let i = 0; i < 5; i++) {
    p.steps.push(makeDoneStep(i));
  }
  // current step is the last one, so there are 4 prior completed steps.

  const ctx = buildContext(p as unknown as Plan, 4, { maxDetailedSummarySteps: 10 });
  for (let i = 0; i < 5; i++) {
    if (!ctx.some((line: string) => line.includes(`[Step ${i}] Done`))) {
      throw new Error(`missing context line for step ${i}: ${JSON.stringify(ctx)}`);
    }
  }
});

run('buildContext prunes older steps when > maxDetailedSummarySteps', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { buildContext, buildSummarizedHistory } = require('../src/context-builder/ContextBuilder');

  // Build a plan with 15 completed steps.
  const p = createPlan('test-plan', 'big task') as unknown as Plan;
  for (let i = 0; i < 15; i++) {
    p.steps.push(makeDoneStep(i, `desc-${i}`, path.join('artifacts', `${i}.txt`)));
  }

  // With limit=3: last 3 should be "Done", the rest pruned.
  const ctx = buildContext(p as unknown as Plan, 14, { maxDetailedSummarySteps: 3 });
  const fullText = ctx.join('\n');

  // The last three completed steps should appear verbatim.
  if (!fullText.includes('[Step 12] Done')) throw new Error('step 12 missing (should be in recent)');
  if (!fullText.includes('[Step 13] Done')) throw new Error('step 13 missing');

  // Earlier steps should NOT appear individually — only a summary line.
  for (let i = 0; i < 12; i++) {
    if (fullText.includes(`[Step ${i}] Done`)) {
      throw new Error(`step ${i} still present verbatim but should be pruned`);
    }
  }

  // There should be a summary line indicating pruned steps.
  if (!fullText.includes('pruned')) throw new Error('expected "pruned" in context');
});

run('buildSummarizedHistory returns compact lines for old steps', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { buildSummarizedHistory } = require('../src/context-builder/ContextBuilder');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p: any = createPlan('test-plan', 'test task');
  for (let i = 0; i < 8; i++) {
    p.steps.push(makeDoneStep(i));
  }

  // With limit=3, should return a pruned summary + recent steps.
  const lines = buildSummarizedHistory(p as unknown as Plan, 3);
  if (lines.length !== 4) throw new Error(`expected 4 lines, got ${JSON.stringify(lines)}`);
  if (!lines[0].includes('pruned')) throw new Error('first line should mention pruned');
});
