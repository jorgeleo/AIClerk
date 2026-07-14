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

# Shell executor test (uses await at top level, separate runner)
echo "=== shell-executor.test.mjs ==="
node out/tests/shell-executor.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# File manager test (uses await at top level, separate runner)
echo "=== file-manager.test.mjs ==="
node out/tests/file-manager.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Tool registry test (uses await at top level, separate runner)
echo "=== tool-registry.test.mjs ==="
node out/tests/tool-registry.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Retry logic test (Session C2)
echo "=== retry-logic.test.mjs ==="
node out/tests/retry-logic.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Sidebar models test (Session D1)
echo "=== sidebar-models.test.mjs ==="
node out/tests/sidebar-models.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Inline completion test (Session D2)
echo "=== inline-completion.test.mjs ==="
node out/tests/inline-completion.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Chat history/test (Session D3)
echo "=== chat-history.test.mjs ==="
node out/tests/chat-history.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }


echo "All tests passed. Packaging .vsix ..."
npx vsce package
