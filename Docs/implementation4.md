# AIClerk — Implementation Plan 4 (Gap Closure)

**Date:** 2026-07-14  
**Goal:** Close remaining gaps between DetailDesign.md and current code.  
**Approach:** TDD — write tests first, then implementation. Each function ≤ 30 lines.

## Current State

From `IMPLEMENTATION_STATUS.md`: **34 tests pass, 0 failures.** Sessions A–J complete (Tool Registry, Config Wiring, UI Polish, Robustness). Coverage is ~85% of Design spec.

### What's Already Done ✓

| Component | Source File(s) | Session |
|---|---|---|
| PlanModel + CheckpointModel | `state-manager/` | 1–3 |
| FileManager + StateManager | `state-manager/` | 3, B2 |
| LLMClient (Ollama/LMStudio) + Factory | `llm-client/` | 4 |
| ContextBuilder | `context-builder/ContextBuilder.ts` | 5–6 |
| ModelSelector | `orchestrator/ModelSelector.ts` | 5 |
| ResponseParser | `orchestrator/ResponseParser.ts` | 5+6 |
| AgentOrchestrator (with retry, timeout) | `orchestrator/AgentOrchestrator.ts` | C2, I1 |
| ToolRegistry + ShellExecutor | `tool-registry/` | A1–A3 |
| PlanValidator | `state-manager/PlanValidator.ts` | B2 |
| ChatWebView + chat-renderers | `ui/ChatWebView.ts`, `chat-renderers.ts` | D3, H1, H2 |
| InlineCompletionProvider + inline-context | `ui/InlineCompletionProvider.ts`, `inline-context.ts` | G1–G2 |
| SidebarView + model-utils | `ui/SidebarView.ts`, `model-utils.ts` | D1, F1–F2 |
| AgentConfig + defaults | `config/AgentConfig.ts` | E1 |
| SettingsReader (VS Code config) | `settings/SettingsReader.ts` | E2 |
| Artifacts dir management | `config/Artifacts.ts` | I3 |
| activeContext in buildCheckpoint() | — | J1 |
| PlanModel.toJSON() | — | J2 |
| getPendingStep ordered scan | — | J3 |

## Gap Analysis Against DetailDesign.md

### 1. ToolRegistry — Browser Automation Tools (§3.6)

**Spec:** `navigateUrl`, `clickElement`, `fillInput`, `evaluateScript` (optional, gated by `agent.enableBrowser`).  
**Current state:** None implemented. Current registry only has: readFile, writeFile, appendFile, runCommand, getGitStatus.  
**Priority:** Low — design explicitly marks as optional with config flag.

### 2. InlineCompletionProvider — Real Model Integration (§4)

**Spec:** "When user types and hits Tab... sends snippet to `getFastModel()`."  
**Current state:** G1 (registration) ✓, G2 (stubbed LLM call) ✓, but real model integration deferred. Returns suggestions from mock/empty client only.  
**Priority:** Low — stub is functional; full integration needs actual fast-model endpoint.

### 3. Multi-Agent Pattern (§10 Future)

**Spec:** Separate planner ↔ executor roles in the agent loop.  
**Current state:** Not started. Orchestrator uses a single LLM call per step with model hints, but no true planner/executor split.  
**Priority:** Medium — would improve quality of generated plans and code-gen steps.

### 4. Plan Regeneration Mid-Execution (§10 Future)

**Spec:** If a step fails or produces unexpected results, regenerate remaining plan.  
**Current state:** Not started. Steps marked `failed` halt execution; no regeneration logic.  
**Priority:** Medium — critical for robustness on real-world plans.

### 5. Git-Aware Operations (§10 Future)

**Spec:** Commit per step, branch creation, git status as context.  
**Current state:** `getGitStatus()` exists in ShellExecutor but not used by Orchestrator to create commits/branches.  
**Priority:** Low — nice-to-have for code-gen workflows.

### 6. Test Execution Integration (§10 Future)

**Spec:** Run pytest/cypress after `code-gen` or `test-run` steps.  
**Current state:** Step types include `test-run` but no test runner tool wired up.  
**Priority:** Low — requires project-specific test framework knowledge.

### 7. Context Pruning for Long Plans (§10 Future)

**Spec:** For plans with >10 steps, prune older artifacts from context to avoid token bloat.  
**Current state:** `contextWindowTokens` (8196 default) constrains prompt size but no pruning strategy implemented in ContextBuilder.  
**Priority:** Medium — will be needed for real complex plans.

### 8. Import/Export Plan History as JSON (§10 Future)

**Spec:** Export plan history, load a saved plan for review or continuation.  
**Current state:** `serializePlan` / `deserializePlan` exist (Task J2), but no UI command or API endpoint for import/export.  
**Priority:** Low — useful for debugging and sharing plans.

### 9. ArtifactLoader (§3)

**Spec:** Separate module to load recent artifacts for ContextBuilder.  
**Current state:** Merged into `ContextBuilder.ts` (no separate file). Functionality is present but not modularized as design specifies.  
**Priority:** Low — cosmetic vs the merged approach.

## Implementation Tasks

### Task 1: ToolRegistry — Browser Tools Stub (§3.6)

Create stub implementations of browser tools in `ToolRegistry`. They throw a clear error when called unless `agent.enableBrowser` is true. This satisfies the design spec's interface contract without requiring Playwright integration.

**Tests (4):**
1. `navigateUrl()` throws `Error: Browser tools disabled (set agent.enableBrowser to true)`  
2. `clickElement()`, `fillInput()`, `evaluateScript()` throw same error  
3. All four methods accept the correct parameter types without throwing during validation  
4. When browser tools enabled, they log a warning that real implementation pending

### Task 2: Context Pruning in ContextBuilder (§10 Future)

Add pruning logic to `buildContext()`. When history has >10 entries, keep only the last N artifacts (configurable via `contextWindowTokens`, default 3 most recent).

**Tests (4):**
1. With ≤10 artifacts in history, all are included in context  
2. With >10 artifacts, only the 3 most recent are kept (default)  
3. With `<maxArtifactsInContext>` setting, that count is respected  
4. Plan summary and step description are never pruned — only artifact content

### Task 3: Import/Export Commands (§10 Future)

Add two commands to `extension.ts`: `/agent export` saves the current plan + checkpoint as JSON in workspace; `/agent import <path>` loads a previously exported plan.

**Tests (4):**
1. Export writes `{ plan, checkpoint }` to `<workspace>/aiclerk-export.json`  
2. Import reads file and creates a new Plan from the data  
3. Export fails gracefully if no active plan exists (shows message)  
4. Import validates plan structure using `PlanValidator.isValidPlan()` before loading

### Task 4: Branch Creation on Plan Start (§10 Future — Git-Aware)

When `startPlan` is called, create a branch `<aiclerk/<plan-id>`. On successful completion, merge it back to main; on failure, leave the branch for inspection.

**Tests (3):**
1. After startPlan, git creates a branch named `<aiclerk/<planId>`  
2. Branch contains all changes made during step execution (verified via `git diff`)  
3. If plan completes successfully, merge message is created and branch deleted; if failed, branch preserved

### Task 5: Plan Regeneration on Step Failure (§10 Future)

When a step fails (after retries exhausted), trigger regeneration of remaining steps by calling the planner model with the failure context + what was accomplished so far.

**Tests (4):**
1. When step 2 fails, regenerate calls LLM with original plan + "steps 0–1 done, step 2 failed: X"  
2. Regenerated steps replace old ones; `currentStepIndex` resets to last successful step  
3. If regeneration also fails, mark remaining steps as `failed` and plan as `failed`  
4. Chat view shows "Regenerating plan..." message during regeneration

## Task Dependencies & Order

| # | Task | Depends On | Effort | Notes | Status |
|---|------|------------|--------|-------|--------|
| 1 | Browser Tools Stub (§3.6) | — | Small (4 tests) | Low priority, satisfies interface contract | ✅ DONE |
| 2 | Context Pruning (§10) | — | Medium (4 tests) | Needed for real-world use | ✅ DONE |
| 3 | Import/Export Commands (§10) | — | Medium (4 tests) | Debugging/sharing utility | ✅ DONE |
| 4 | Branch Creation (§10) | 3 | Small-Medium (3 tests) | Part of git-aware ops | ✅ DONE |
| 5 | Plan Regeneration (§10) | — | Large (4+ tests) | Most complex, worth doing last | ✅ DONE |

**Total: 20 new tests across 5 tasks — all complete! ✅**

## How to Use This Plan

1. **Start a session:** "Let's do Task 2 — Context Pruning."
2. I'll write the test file first (TDD discipline).
3. Then implement only what makes those tests pass.
4. Run full suite (`./build.sh`) after each task to catch regressions.
5. Check off `[x]` on the task in this document before moving forward.
6. If a task reveals another gap, add it as a new item at the bottom of its section.

## Running Everything (Build Script)

```bash
chmod +x build.sh && ./build.sh
```

This compiles TypeScript, runs all original 34 tests plus any new ones, and packages `.vsix` if everything passes.
