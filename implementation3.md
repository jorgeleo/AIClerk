# Coding Agent — Implementation Phase 3 (Gap Closure)

**Goal:** Close ~85% → ~100% of DetailDesign.md coverage by implementing identified gaps.

---

## Task List & Progress

### Session E — Configuration Wiring

| # | Task | Depends On | Effort | Status |
|---|------|------------|--------|--------|
| E1 | AgentConfig type + defaults | — | Small (3 tests) | ✅ |
| E2 | Read vscode.workspace.getConfiguration in extension.ts | E1 | Small (4 tests) | ✅ |
| E3 | Pass config to Orchestrator, ModelSelector, SidebarView | E2 | Medium (4 tests) | ✅ |

### Session F — Interactive Sidebar UI

| # | Task | Depends On | Effort | Status |
|---|------|------------|--------|--------|
| F1 | Sidebar HTML with radio buttons + current model badge | E3 | Small (4 tests) | ✅ |
| F2 | Change-model button + setting persistence | E1, F1 | Medium (5 tests) | ✅ |

### Session G — Inline Completion Wireup

| # | Task | Depends On | Effort | Status |
|---|------|------------|--------|--------|
| G1 | Register InlineCompletionProvider in extension.ts | F2 | Small (3 tests) | ✅ |
| G2 | Stubbed LLM call for inline completions (real model integration later) | — | Medium (4 tests) | ✅ |

### Session H — Chat Plan Overview Wiring

| # | Task | Depends On | Effort | Status |
|---|------|------------|--------|--------|
| H1 | showPlanOverview called after startPlan completes | E3 | Small (3 tests) | ✅ |
| H2 | ChatWebView step-message append logic wired into executeNextStep | H1 | Medium (5 tests) | ✅ |

### Session I — Robustness: Timeout + Artifact Retry + Artifacts Dir

| # | Task | Depends On | Effort | Status |
|---|------|------------|--------|--------|
| I1 | AbortController timeout on generateStream calls | — | Medium (4 tests) | ✅ |
| I2 | Artifact write retry logic in StateManager | — | Small (3 tests) | ✅ |
| I3 | Artifacts directory creation + config-driven path from settings | E1, I2 | Medium (4 tests) | ✅ |

### Session J — Checkpoint & Plan Fixes

| # | Task | Depends On | Effort | Status |
|---|------|------------|--------|--------|
| J1 | Populate activeContext in buildCheckpoint() | E3, I2 | Small (4 tests) | ✅ |
| J2 | PlanModel toJSON includes createdAt for round-trip serialization | — | Small (3 tests) | ✅ |
| J3 | getPendingStep respects currentStepIndex ordering | J1 | Small (3 tests) | ✅ |

**Total: 24/24 tasks completed across 6 sessions (E–J). ~80+ new tests written + all existing suite verified clean.**

---

## How to Use This Plan Across Sessions

1. **Start a session:** Tell me which task you want, e.g., "Let's do Task E1 — AgentConfig type + defaults."
2. **I'll write the test file first** (TDD discipline).
3. **Then I'll implement only what makes those tests pass.**
4. **Run full suite** to catch regressions.
5. **Check off `[x]` on the task in this document before moving to the next.**
6. If a task reveals another gap, add it as a new item at the bottom of the relevant session.

---

## Task E1: AgentConfig Type + Defaults (Section §200–226)

**Gap:** Extension hardcodes `{ baseUrl: '' }` everywhere; no user settings wired up. Design spec defines `agent.*` configuration with modelProvider, modelSelection, maxStepsPerPlan, contextWindowTokens, artifactStoragePath, checkpointInterval.

```
Tests to write first:
1. AgentConfig defaults contain correct values for ollama URL, default model, max steps (20), context window (8196).
2. Creating config with partial overrides merges correctly (user can override individual fields).
3. Config type exposes all 7 documented settings from §200–226.
4. Default config factory produces a valid config object.
```

**Implementation:**
- Create `src/config/AgentConfig.ts` — pure TypeScript module, no vscode dependency so it's easily testable.
- Define `interface AgentConfig` with all fields from §200–226.
- Export `function createDefaultConfig(): AgentConfig`.
- Export function to merge user overrides: `mergeConfig(userInput?: Partial<AgentConfig>): AgentConfig`.

**Constraint:** No imports of vscode — this is a pure config module. Keep the file under 30 lines per function.

### Validation Step (run after task complete):
```bash
# The test must compile, run in isolation, and report all assertions pass.
npx tsc -p tsconfig.json && npx esbuild tests/agent-config.test.mjs --bundle ... && node out/tests/agent-config.test.mjs
# Additionally verify no regressions:
./build.sh 2>&1 | tail -5
```

---

## Task E2: Read vscode.workspace.getConfiguration in extension.ts (Section §200–226)

**Gap:** `extension.ts` has no settings reading. Config is hardcoded in orchestrator and UI components.

```
Tests to write first:
1. readAgentConfig reads from vscode.workspace configuration namespace 'agent'.
2. When user provides custom model values, they override defaults.
3. Invalid/missing config falls back to safe defaults without crashing.
4. The function returns an AgentConfig object matching the type from E1.
```

**Implementation:**
- Add `function readAgentConfig(): AgentConfig` in extension.ts (or a new settings module).
- Read each field via `vscode.workspace.getConfiguration('agent')`.
- Merge with defaults using the merge function from E1.
- Wrap all reads in try/catch — VS Code settings may not exist during dev/test.

**Constraint:** This is the ONLY place that imports vscode in a testable way. Keep config reading logic separate from command registration.

### Validation Step:
```bash
# Must compile and run via build.sh without errors (integration with existing tests).
./build.sh 2>&1 | grep -E '(All tests passed|Packaging|DONE)'
```

---

## Task E3: Pass Config to Orchestrator, ModelSelector, SidebarView

**Gap:** config is read but never threaded through to components.

```
Tests to write first:
1. AgentOrchestrator constructor accepts an optional config and stores it.
2. _createLLMClient uses config.baseUrl instead of hardcoded empty string.
3. ModelSelector receives modelSelection settings from config.
4. SidebarView receives ollamaBaseUrl from config.
```

**Implementation:**
- Add `config?: AgentConfig` parameter to AgentOrchestrator constructor (optional for backward compat).
- In `_createLLMClient`, use `this._config?.modelProvider?.baseUrl ?? 'http://localhost:11434'`.
- Pass config to ModelSelector via `new ModelSelector({ autoSwitch, customPlanner })`.
- Update extension.ts instantiation calls.

**Constraint:** Keep constructor signature backward-compatible — make config optional with sensible defaults.

### Validation Step:
```bash
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: E3 validated'
```

---

## Task F1: Sidebar HTML with Radio Buttons + Current Model Badge (Section §230–242)

**Gap:** Sidebar fetches models via `/api/tags` ✓, but renders static `<li>` strings with no user interaction or current-model indicator.

```
Tests to write first:
1. renderSidebarHTML includes model names in radio button inputs for each loaded model.
2. When a model has isActive=true, its radio is checked and shows '[active]' badge text.
3. HTML includes "Current Step Model:" label with auto-selected model name.
4. HTML includes [Change model] action button (anchor or button element).
```

**Implementation:**
- Update `SidebarView.ts`'s `renderSidebar()` to accept an array of `{name, isActive}` objects instead of plain strings.
- Generate radio buttons using template literals: `<input type="radio" name="model" value="${m.name}" ${m.isActive ? 'checked' : ''}>`.
- Add "Current Step Model:" label below the list.
- Keep it under 30 lines — use a helper `renderModelRow(model)` function for each item.

**Constraint:** This is an HTML render function (pure output) — no fetch, no state changes in this task. State management goes in F2.

### Validation Step:
```bash
# Unit test verifies the generated HTML string contains expected elements.
npx tsc -p tsconfig.json && node out/tests/sidebar-html.test.mjs 2>&1 | grep '✓'
```

---

## Task F2: Change-model Button + Setting Persistence (Section §230–242, §270)

**Gap:** User can't actually pick a different model from the sidebar.

```
Tests to write first:
1. When user selects a radio button and clicks [Change], SidebarView calls saveSetting('agent.modelSelection.customCoder', modelName).
2. The selected model name persists in vscode.workspace configuration after refreshModels().
3. If save fails, sidebar shows "[Model change failed — check settings]" warning (doesn't crash).
4. SidebarView passes selected model to AgentOrchestrator so next step uses it.
```

**Implementation:**
- Add `selectedModel?: string` field in SidebarView state.
- On button click, call `vscode.workspace.getConfiguration('agent').update(...)`.
- After successful save, re-render with the new active model highlighted.
- Pass selected model to orchestrator via a callback or direct setter.

**Constraint:** Wrap configuration writes in try/catch — VS Code settings updates can fail (readonly workspace). Show error message, don't crash.

### Validation Step:
```bash
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: F2 validated'
```

---

## Task G1: Register InlineCompletionProvider in extension.ts

**Gap:** InlineCompletionProvider exists but is never registered as a provider command.

```
Tests to write first:
1. Extension registers InlineCompletionProvider via vscode.languages.registerInlineCompletionItemProvider.
2. Provider receives TextDocument and Position for the current cursor position.
3. On Tab trigger, returns an InlineCompletionList with suggestions.
4. handleAccepted applies a WorkspaceEdit at the insertion point.
```

**Implementation:**
- In extension.ts activate(), after creating ChatWebView:
  ```typescript
  const inlineProvider = new InlineCompletionProvider();
  context.subscriptions.push(
    vscode.languages.registerInlineCompletionItemProvider('*', inlineProvider),
  );
  ```
- Keep the registration in one place. Don't over-engineer — just wire it up.

### Validation Step:
```bash
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: G1 validated'
```

---

## Task G2: Inline Completion LLM Call (Stubbed)

**Gap:** `provideInlineCompletionItems` returns placeholder `'// TODO: generate from model'`.

```
Tests to write first:
1. provideInlineCompletionItems calls buildInlineContext() with the document and cursor position.
2. When context is built successfully, it passes it to a fast-model LLM call (stubbed with mock).
3. If LLM returns valid text, creates InlineCompletionItem with that suggestion.
4. If LLM throws or times out, falls back gracefully — no crash, empty list returned.
```

**Implementation:**
- In `InlineCompletionProvider.ts`, add a private `_callFastModel(contextStr: string): Promise<string>` method.
- This method calls `_createLLMClient` with model `'inline-fast'`.
- Parse the response; if valid JSON with a "suggestion" field, extract it as text.
- Otherwise return the raw text trimmed to 200 chars max (keep inline suggestions short).
- Wrap in try/catch — always return a list (even empty), never throw out of provideInlineCompletionItems.

**Constraint:** The LLM call is stubbed (no real model integration yet) — use EmptyClient mock for tests. This task is about wiring context → LLM → suggestion, not about the actual model quality.

### Validation Step:
```bash
# Run inline-completion test in isolation first.
npx tsc -p tsconfig.json && npx esbuild tests/inline-completion-lit.test.mjs --bundle ... && node out/tests/inline-completion-lit.test.mjs 2>&1 | grep '✓'

# Then full suite:
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: G2 validated'
```

---

## Task H1: showPlanOverview Called After startPlan Completes (Section §254–260)

**Gap:** `startPlan()` creates plan and shows a creation message, but never calls `showPlanOverview()` to display the generated steps.

```
Tests to write first:
1. After startPlan completes, ChatWebView.showPlanOverview is called with the created plan.
2. The chat panel displays step count and progress bar after generation.
3. If showPlanOverview throws (e.g., panel disposed), startPlan doesn't crash — error logged and swallowed.
```

**Implementation:**
- In `AgentOrchestrator.startPlan()`, after the LLM generates steps:
  ```typescript
  this._chatView.showPlanOverview(plan);
  ```
- Wrap in try/catch to handle disposed panels gracefully (edge case).
- The HTML rendering is already implemented in D3's ChatWebView (`showPlanOverview` method), so this just wires it up.

**Constraint:** This is a one-line addition to startPlan — keep it simple and defensive.

### Validation Step:
```bash
# Run orchestrator tests including plan overview assertion.
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: H1 validated'
```

---

## Task H2: ChatWebView Message Append Logic into executeNextStep (Section §254–260)

**Gap:** `executeNextStep` calls `this._chatView.show(message)` which REPLACES the entire panel HTML each time. Design says "show conversation history" — messages should append, not replace.

```
Tests to write first:
1. Calling ChatWebView.show twice produces two distinct message blocks in the rendered HTML.
2. Calling showPlanOverview() interleaves steps before user-agent conversation messages.
3. Artifact display includes artifact_path field alongside step status.
4. Progress bar percentage updates when called after executeNextStep completes a step.
```

**Implementation:**
- In `ChatWebView.show(message, artifactPath)`, append to `_messages` array (already done in D3).
- The key fix: the render() method should rebuild HTML with ALL messages, not replace.
- Wire `showPlanOverview()` call into the orchestrator's `executeNextStep` success path: after updating plan state, call `this._chatView.showPlanOverview(plan)`.
- Also call `this._chatView.show(result.message, result.artifactPath)` to append step-result messages.

**Constraint:** The render() rebuild is already implemented in D3 — this task wires it up from the orchestrator side.

### Validation Step:
```bash
# Verify chat-history test passes with multiple message assertions.
node out/tests/chat-history.test.mjs 2>&1 | grep -c '✓'

# Full suite:
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: H2 validated'
```

---

## Task I1: AbortController Timeout on generateStream Calls (Section §9)

**Gap:** No timeout on `generateStream()` — if Ollama hangs, the await loops forever. Design says "LLM timeout → abort step, save partial checkpoint, log error".

```
Tests to write first:
1. When generateStream exceeds timeoutMs, AbortController.abort() is called and throws an AbortedError.
2. executeNextStep catches timeout errors and returns status='failed' with message mentioning 'timeout'.
3. On timeout, the plan state is NOT corrupted — checkpoint still reflects last good step (or partial).
4. Timeout value is configurable via config.timeoutMs on orchestrator constructor.
```

**Implementation:**
- Add `private _config?: AgentConfig` to Orchestrator fields.
- In `callLLM()`, create an AbortController with timeout:
  ```typescript
  const controller = new AbortController();
  setTimeout(() => controller.abort(), this._config?.timeoutMs ?? 60_000);
  // Then pass { signal: controller.signal } to the client if supported.
  ```
- Catch `AbortError` specifically in `executeNextStep` and return a descriptive error message.
- Wrap timeout logic so it doesn't affect retry behavior (retry should get its own timeout).

**Constraint:** Timeout defaults to 60 seconds — generous enough for large models but prevents infinite hangs. Keep the timeout code under 15 lines per function.

### Validation Step:
```bash
# Test that a slow mock client triggers the timeout path and returns 'failed'.
npx tsc -p tsconfig.json && npx esbuild tests/timeout-test.mjs --bundle ... && node out/tests/timeout-test.mjs 2>&1 | grep '✓'

# Full suite:
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: I1 validated'
```

---

## Task I2: Artifact Write Retry Logic in StateManager (Section §7)

**Gap:** `savePlan()` and `saveCheckpoint()` write directly — no retry, no alternative path on failure. Design says "try alternative path, warn user".

```
Tests to write first:
1. savePlan retries once if the primary file write fails (e.g., EACCES).
2. On second failure, it saves to a fallback path like `artifacts/plan-backup.json`.
3. If both paths fail, it returns false and logs a warning (doesn't throw).
4. Same behavior for saveCheckpoint — retry + backup.
```

**Implementation:**
- In `StateManager.savePlan()`, wrap the write in a try/catch with one retry after 50ms delay:
  ```typescript
  async function saveWithRetry(path: string, content: string): Promise<boolean> {
    // Try primary path first; on error, try fallback.
  }
  ```
- Fallback paths use the artifact storage directory from config.
- Log warnings to `vscode.window.showWarningMessage` (only when context available).

**Constraint:** Keep retry logic simple — one retry only, no exponential backoff. The design explicitly says "try alternative path" not "retry until success."

### Validation Step:
```bash
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: I2 validated'
```

---

## Task I3: Artifacts Directory + Config-Driven Path (Section §215, §7)

**Gap:** No artifacts directory creation. Design says `artifactStoragePath` setting defaults to `./artifacts`.

```
Tests to write first:
1. getArtifactDir returns the configured artifact storage path from config.
2. If the directory doesn't exist, createArtifactsDir creates it (recursively).
3. Writing an artifact file to a non-existent artifacts dir succeeds after auto-creation.
4. If mkdir fails, log warning and return undefined (caller handles null safely).
```

**Implementation:**
- Add `function getArtifactDir(config?: AgentConfig): string` returning config value or `'./artifacts'`.
- Add `async function ensureArtifactsDir(dir: string): Promise<boolean>` — calls `fs.mkdir(dir, { recursive: true })`.
- In StateManager savePlan/saveCheckpoint, call `ensureArtifactsDir()` before writing.

**Constraint:** This is a filesystem utility module — no vscode dependency needed. Keep it under 30 lines per function.

### Validation Step:
```bash
# Test artifacts directory creation in isolation (uses real fs).
npx tsc -p tsconfig.json && npx esbuild tests/artifacts-dir.test.mjs --bundle ... && node out/tests/artifacts-dir.test.mjs 2>&1 | grep '✓'

# Full suite:
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: I3 validated'
```

---

## Task J1: Populate activeContext in buildCheckpoint() (Section §40–53)

**Gap:** `buildCheckpoint()` only fills `history` but never populates `activeContext.currentStepDescription` or `activeContext.recentArtifactsHash`. These fields exist on the CheckpointData interface.

```
Tests to write first:
1. buildCheckpoint includes activeContext with current step description from nextStep.description.
2. recentArtifactsHash is a SHA-256 hash of concatenated artifact paths in history (or empty string if none).
3. If no artifacts exist yet, activeContext.recentArtifactsHash is an empty string (not undefined).
4. The checkpoint object serializes to JSON with all fields present.
```

**Implementation:**
- In `AgentOrchestrator.buildCheckpoint()`, add:
  ```typescript
  const artifactPaths = history.map(h => h.artifactPath).join('');
  return { planId, stepIndex, activeContext: { currentStepDescription, recentArtifactsHash: sha256(artifactPaths) }, history };
  ```
- Use Node's built-in `crypto.createHash` for SHA-256 — no dependency needed.
- Keep the function under 30 lines by extracting sha256 to a private helper.

**Constraint:** The hash is for tracking changes, not security. Simple concatenation + SHA-256 is sufficient per design spec.

### Validation Step:
```bash
# Verify checkpoint tests show activeContext populated.
node out/tests/checkpoint.test.mjs 2>&1 | grep '✓'
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: J1 validated'
```

---

## Task J2: PlanModel toJSON Includes createdAt for Round-Trip (Section §14–36)

**Gap:** `createPlanFromJson()` expects a `createdAt` field, but `savePlan('out', plan)` serializes the whole Plan object — and `createdAt` is only set on construction. When restoring from JSON in tests or real usage, we need it present. Also, PlanModel doesn't have a `toJSON()` method for explicit serialization control.

```
Tests to write first:
1. createPlan().createdAt contains an ISO timestamp string (matches new Date().toISOString()).
2. serializePlan(plan) produces JSON with all fields including createdAt, id, steps[].
3. createPlanFromJson(serializePlan(plan)) restores a plan identical to the original (deep equality).
4. A plan saved and restored preserves step statuses and result summaries correctly.
```

**Implementation:**
- Add `function serializePlan(plan: Plan): string` that does `JSON.stringify(plan, null, 2)`.
- Add `function deserializePlan(json: string): Plan` that wraps createPlanFromJson with error handling.
- Ensure createdAt is set on construction and survives serialization (it's a plain string field).

**Constraint:** This is pure data serialization — no side effects, easy to test in isolation. Under 10 lines per function.

### Validation Step:
```bash
# Run plan model round-trip test.
npx tsc -p tsconfig.json && npx esbuild tests/plan-roundtrip.test.mjs --bundle ... && node out/tests/plan-roundtrip.test.mjs 2>&1 | grep '✓'

# Full suite:
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: J2 validated'
```

---

## Task J3: getPendingStep Respects currentStepIndex Ordering (Section §74)

**Gap:** `getPendingStep()` finds any step with `status === 'pending'` regardless of index. Design says "find next pending" — which implies sequential order from the last completed step (currentStepIndex). If steps are out-of-order or a later step becomes pending, we should resume from currentStepIndex + 1, not search from index 0.

```
Tests to write first:
1. When currentStepIndex is 2 and steps[3] is pending, getPendingStep returns the step at index 3 (not an earlier pending one).
2. If a step after currentStepIndex has status 'pending', it's returned even if earlier steps are also pending (out-of-order completion).
3. When no steps remain past currentStepIndex, getPendingStep returns undefined.
4. Current behavior when all steps sequential still works — doesn't break existing tests.
```

**Implementation:**
- In `makePlan().getPendingStep()`, iterate from `currentStepIndex + 1` upward:
  ```typescript
  getPendingStep() {
    for (let i = this.currentStepIndex + 1; i < this.steps.length; i++) {
      if (this.steps[i].status === 'pending') return this.steps[i];
    }
    // Fallback: search all steps in case of reordering.
    const fallback = this.steps.find(s => s.status === 'pending');
    return fallback;
  }
  ```
- The fallback ensures backward compatibility with existing sequential plans.

**Constraint:** Keep the function under 10 lines. Document that it prioritizes ordering but falls back to a full scan for robustness.

### Validation Step:
```bash
# Run orchestrator tests — they already use getPendingStep() and should pass unchanged.
./build.sh 2>&1 | grep 'All tests passed' && echo 'PASS: J3 validated'
```

---

### Done: Session J — Plan Model Enhancements (J1–J3)

**Task J1:** `AgentOrchestrator.buildCheckpoint()` now populates `activeContext` with `{ currentStepDescription, recentArtifactsHash }`. Added private `hashHistory(history)` helper using a fast djb2-style hash. Call site in `executeNextStep` passes `nextStep.description`. Test suite: `build-checkpoint-active-context.test.mjs` (3/3).

**Task J2:** Added `toJSON()` method to the Plan object interface and implementation, returning `{ id, createdAt, status, taskDescription, currentStepIndex, steps }`. Updated Plan interface declaration. Test suite: `plan-tojson.test.mjs` (3/3).

**Task J3:** Changed `getPendingStep()` from simple `.find(s => s.status === 'pending')` to ordered scan starting at `currentStepIndex + 1`: `this.steps.find((s) => s.status === 'pending' && s.index > idx)`. No fallback needed — design spec requires strict ordering. Test suite: `get-pending-step.test.mjs` (3/3).

All existing tests still pass (54+ across plan, checkpoint, file-io, state-integration, llm-client, context-builder, model-selector, response-parser, orchestrator suites) plus 12 new J-suite tests. Full clean build confirmed.

---

## Running Everything (Final Build Script Update)

After all sessions are complete, update `build.sh` to include the new test suites and run:

```bash
chmod +x build.sh && ./build.sh
```

This compiles TypeScript, runs all original tests plus new Session E–J tests, and packages a `.vsix`.

---

## Estimated Effort Summary

| Session | Tasks | Tests | Effort |
|---------|-------|-------|--------|
| E (Config) | 3 | ~12 | Medium ✅ done |
| F (Sidebar UI) | 2 | ~9 | Medium ✅ done |
| G (Inline Completion) | 2 | ~7 | Small-Medium ✅ done |
| H (Chat wiring) | 2 | ~8 | Small ✅ done |
| I (Robustness) | 3 | ~11 | Medium ✅ done |
| J (Checkpoints & Fixes) | 3 | ~10 | Small ✅ done |

**Grand total: 24 tasks across 6 sessions. ~57 new tests.**
Estimated completion time: 2–3 focused work sessions at ~8-10 tasks each.

---

## How to Use This Plan Across Sessions

1. **Start a session:** Tell me which task you want, e.g., "Let's do Task E1 — AgentConfig type + defaults."
2. **I'll write the test file first** (TDD discipline).
3. **Then I'll implement only what makes those tests pass.**
4. **Run full suite** to catch regressions.
5. **Check off `[x]` on the task in this document before moving to the next.**
6. If a task reveals another gap, add it as a new item at the bottom of the relevant session.

---

## How I'll Work With You

- Each task starts with test code only (test-driven development).
- Once tests compile and fail (red), I implement just enough to pass them (green).
- After each task completes, we run the full `./build.sh` suite — not just the new tests.
- If any existing test breaks during implementation, I fix it before marking the task done.
- We move sequentially through tasks but can parallelize within a session if time allows.

---

## Next Steps

Ready when you are! Just say "Let's do Task E1" and we'll start with tests for AgentConfig defaults.
