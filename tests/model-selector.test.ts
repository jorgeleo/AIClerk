// Session 5/6 — Tests for ModelSelector (written before implementation)
import { run } from './test-runner';

run('selectFor planner-heavy steps returns a heavy model config', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ms = require('../src/orchestrator/ModelSelector');
  const selector = new ms.ModelSelector({ autoSwitch: true });
  const result = selector.selectFor('plan' as any);

  if (result.model !== 'planner-heavy') throw new Error(`expected planner-heavy, got ${result.model}`);
});

run('selectFor code-gen steps returns a coder model config', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ms = require('../src/orchestrator/ModelSelector');
  const selector = new ms.ModelSelector({ autoSwitch: true });
  const result = selector.selectFor('code-gen' as any);

  if (result.model !== 'coder-light') throw new Error(`expected coder-light, got ${result.model}`);
});

run('selectFor inline steps returns the fastest model config', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ms = require('../src/orchestrator/ModelSelector');
  const selector = new ms.ModelSelector({ autoSwitch: true });
  const result = selector.selectFor('inline' as any);

  if (result.model !== 'inline-fast') throw new Error(`expected inline-fast, got ${result.model}`);
});

run('selectFor review/test-run uses a light model config', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ms = require('../src/orchestrator/ModelSelector');
  const selector = new ms.ModelSelector({ autoSwitch: true });
  const result1 = selector.selectFor('review' as any);
  const result2 = selector.selectFor('test-run' as any);

  if (result1.model !== 'light') throw new Error(`expected light, got ${result1.model}`);
  if (result2.model !== 'light') throw new Error(`expected light for test-run, got ${result2.model}`);
});

run('selectFor respects user override when autoSwitch is disabled', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const ms = require('../src/orchestrator/ModelSelector');
  const selector = new ms.ModelSelector({ autoSwitch: false, customPlanner: 'my-planner-model' });
  const result = selector.selectFor('plan' as any);

  if (result.model !== 'my-planner-model') throw new Error(`expected my-planner-model, got ${result.model}`);
});
