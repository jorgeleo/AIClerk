#!/bin/bash
set -euo pipefail

# Build — compile, test, and produce a .vsix if all tests pass
echo "=== Compiling TypeScript ==="
npx tsc -p tsconfig.json

# Bundle ES module (.mjs) tests with esbuild so they can find source files.
mkdir -p out/tests
for f in tests/*.mjs; do
  [ -f "$f" ] || continue
  base=$(basename "$f" .mjs).mjs
  npx esbuild --bundle --format=esm --platform=node --outfile="out/tests/$base" "$f" >/dev/null 2>&1 || true
done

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

# Agent config reader test (Session E2)
echo "=== agent-config-reader.test.mjs ==="
node out/tests/agent-config-reader.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Sidebar change-model persistence test (Session F2)
echo "=== change-model.test.mjs ==="
node out/tests/change-model.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Inline completion registration test (Session G1)
echo "=== inline-completion-reg.test.mjs ==="
node out/tests/inline-completion-reg.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Inline completion LLM stub test (Session G2)
echo "=== inline-completion-lit.test.mjs ==="
node out/tests/inline-completion-lit.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Chat plan overview wiring test (Session H1-H2)
echo "=== chat-plan-wiring.test.mjs ==="
node out/tests/chat-plan-wiring.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Timeout on generateStream (Session I1)
echo "=== timeout-test.mjs ==="
node out/tests/timeout-test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Artifact retry logic (Session I2)
echo "=== retry-logic.test.mjs ==="
node out/tests/retry-logic.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Artifacts directory creation (Session I3)
echo "=== artifacts-dir.test.mjs ==="
node out/tests/artifacts-dir.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Task 1: Browser tools stub (§3.6)
echo "=== browser-tools.test.mjs ==="
node out/tests/browser-tools.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Task 2: Context pruning (§10 Future)
echo "=== context-pruning.test.mjs ==="
node out/tests/context-pruning.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Task 3: Import/Export Commands (§10 Future)
echo "=== import-export.test.mjs ==="
node out/tests/import-export.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Task 4: Branch Creation (Task 5 in plan, §10 Future — Git-Aware)
echo "=== branch-creation.test.mjs ==="
node out/tests/branch-creation.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }

# Task 5: Plan Regeneration on Step Failure (§10 Future)
echo "=== regenerate-plan.test.mjs ==="
node out/tests/regenerate-plan.test.mjs || { echo "FAIL: tests failed — aborting build."; exit 1; }


echo "All tests passed. Packaging .vsix ..."
npx vsce package
