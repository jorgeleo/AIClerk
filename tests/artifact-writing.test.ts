// Task 2 (Session 2) — Tests for writeArtifact().
import { run } from './test-runner';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

run('writeArtifact creates file in artifacts directory with expected content', async () => {
  const { writeArtifact } = require('../src/state-manager/StateManager');

  // Use a temp dir so we don't pollute the project.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiclerk-test-'));
  try {
    await writeArtifact(tmpDir, 'plan-123', 0, '{ "result": "ok" }');

    // Check file was created in the artifacts subdirectory.
    const filePath = path.join(tmpDir, 'artifacts', 'step_plan-123_0.txt');
    if (!fs.existsSync(filePath)) {
      throw new Error(`artifact file not found at ${filePath}`);
    }

    // Check content matches exactly.
    const content = fs.readFileSync(filePath, 'utf-8').trim();
    if (content !== '{ "result": "ok" }') {
      throw new Error(`expected content to match, got "${content}"`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true });
  }
});
