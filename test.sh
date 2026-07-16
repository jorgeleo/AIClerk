#!/bin/bash
set -euo pipefail

# Test — compile TypeScript and run all tests
echo "=== Compiling TypeScript ==="
npx tsc -p tsconfig.json

TESTS=(
  artifact-writing.test.js
  browser-engine.test.js
  checkpoint-enhanced.test.js
  checkpoint-recovery.test.js
  checkpoint.test.js
  git-checkpoint.test.js
  file-io.test.js
  state-integration.test.js
  llm-client.test.js
  context-builder.test.js
  model-selector.test.js
  response-parser.test.js
  orchestrator.test.js
  context-wiring.test.js
  plan-loop.test.js
  settings-schema.test.js
  sidebar-view.test.js
  hashline-edits.test.js
  stream-abort-rules.test.js
  ast-edit.test.js
)

echo ""
for t in "${TESTS[@]}"; do
  echo "=== $t ==="
  node out/tests/$t || exit 1
done

# Also run the final integration test (uses 'await' so needs a separate runner)
echo "=== final-integration.test.js ==="
node out/tests/final-integration.test.js

echo ""
echo "All tests passed."
