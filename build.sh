#!/bin/bash
set -euo pipefail

# Build — compile, test, and produce a .vsix if all tests pass
echo "=== Compiling TypeScript ==="
npx tsc -p tsconfig.json

TESTS=(
  plan.test.js
  checkpoint.test.js
  file-io.test.js
  state-integration.test.js
  llm-client.test.js
  context-builder.test.js
  model-selector.test.js
  response-parser.test.js
  orchestrator.test.js
)

echo ""
for t in "${TESTS[@]}"; do
  echo "=== $t ==="
  node out/tests/$t || { echo "FAIL: tests failed — aborting build."; exit 1; }
done

# Final integration test (uses 'await' at top level, separate runner)
echo "=== final-integration.test.js ==="
node out/tests/final-integration.test.js || exit 1

echo ""
echo "All tests passed. Packaging .vsix ..."
npx vsce package
