# Implementation Plan v5 — Fill Design Gaps in AIClerk

## Session Guide

This project spans multiple coding sessions. Each section below is **self-contained** and can be done independently:
- Verify the `package.json` compiles (`npm run compile`) after each session.
- Run tests with `sh test.sh`.
- Commit before moving to the next session so you can resume from a clean state.

---

## Task 1 — Wire ContextBuilder output into Orchestrator (Design §7)

**Problem:** `buildContext()` returns an array of strings but `executeNextStep()` ignores it and calls LLM with empty messages `{messages: []}`.

### Files to edit
- `src/orchestrator/AgentOrchestrator.ts` — method `callLLM(context, model)` (line ~121)
- `src/orchestrator/AgentOrchestrator.ts` — method `executeNextStep()` (line ~255)

### Changes
**In `callLLM`:** Replace the hardcoded `{messages: []}` with the real context parameter. The method signature should stay `(context, model)` and use whatever array is passed in:
```ts
// BEFORE: this._createLLMClient(...).generateStream({ messages: [] })
// AFTER:  client.generateStream(context)   // caller already built the context array
```

**In `executeNextStep`:** Use the return value of `buildContext()`. After building context, pass it to `callLLM` instead of `{messages: []}`:
```ts
const ctx = buildContext(plan, nextStep.index);
let parsed = await this.tryWithRetry(ctx, selectedModel.model);
```

### Tests to write first (`tests/context-wiring.test.ts`)
1. Test that `executeNextStep()` calls `_createLLMClient` with a non-empty context array when called on a plan.
2. Run `sh test.sh` — expect failure (context is `{messages: []}`).
3. Implement the changes above, re-run until green.

### Verification
- Read the file to confirm no `{messages: []}` remains in live code paths.

---

## Task 2 — Write artifacts to disk after step completion (Design §9)

**Problem:** Orchestrator records `artifactPath` in steps but never writes content to disk.

### Files to create/edit
- `src/state-manager/StateManager.ts` — add `writeArtifact(dir, planId, stepIndex, content)` method (~15 lines)
- `src/orchestrator/AgentOrchestrator.ts` — call it after parsing result in `executeNextStep()`

### Changes
**In `StateManager`:** Add a small helper:
```ts
export function writeArtifact(dir: string, planId: string, stepIndex: number, content: string): void {
  const dirPath = path.join(dir, 'artifacts');
  fs.mkdirSync(dirPath, { recursive: true });
  fs.writeFileSync(path.join(dirPath, `step_${planId}_${stepIndex}.txt`), content);
}
```

**In `executeNextStep`:** After parsing and before updating step status, write the response body as artifact:
```ts
const parsed = await this.tryWithRetry(ctx, selectedModel.model);
await this.writeArtifact(plan.id, nextStep.index, JSON.stringify(parsed));
// ... rest of existing code unchanged
```

### Tests to write first (`tests/artifact-writing.test.ts`)
1. Test `writeArtifact()` creates a file with expected content.
2. Run `sh test.sh` — expect failure (no such function).
3. Implement, re-run until green.

### Verification
- Manually inspect that a file appears in the artifacts directory after a plan step.

---

## Task 3 — Implement StateStore (Design §8)

**Problem:** No `state/<key>.json` filesystem KV store exists yet. This is needed for checkpoint resume and cross-step variable persistence.

### Files to create
- `src/state-manager/StateStore.ts` (~120 lines total, split into small methods)

### API surface (matches design exactly)
```ts
export class StateStore {
  constructor(private _dir: string) {}
  get(key: string): Promise<unknown>
  set(key: string, value: unknown): void
  delete(key: string): void
  list(): Promise<string[]>
}
```

### Implementation sketch (split into helpers)
- `loadStateDir()` — read all `.json` files from state/ directory
- `saveStateFile(key, data)` — write single key file with timestamp + version
- `buildKeyPath(key)` — resolve to `<dir>/<key>.json`

**File format per key:** `{ value: <any>, updated_at: ISO, version: number }`

### Tests to write first (`tests/state-store.test.ts`)
1. Test `set()` writes a file in `<dir>/<key>.json` with correct format.
2. Test `get()` reads it back correctly, returns null for missing key.
3. Test `delete()` removes the file.
4. Run `sh test.sh` — expect failure (no such module).
5. Implement StateStore, re-run until green.

### Verification
- Read `StateStore.ts` to verify API matches design §8 spec exactly.

---

## Task 4 — Enhance CheckpointModel with state_snapshot and state_hash (Design §3)

**Problem:** Current checkpoint model is missing `state_snapshot` (current_file, variables KV store) and `state_hash` fields from the design doc.

### Files to edit
- `src/state-manager/CheckpointModel.ts` — add optional `stateSnapshot` field with `{ currentFile?: string; variables?: Record<string, unknown> }` shape
- `src/state-manager/StateManager.ts` — compute state hash after each save (simple SHA256 of directory listing)

### Changes
**CheckpointModel:** Add to the interface and class:
```ts
interface ActiveContext { ... }
interface StateSnapshot { currentFile?: string; variables?: Record<string, unknown>; }
export interface CheckpointData { planId; stepIndex; activeContext; history; stateSnapshot?: StateSnapshot; stateHash?: string; }
```

**StateManager:** In `saveCheckpoint`, compute a hash of the state directory (list files + sizes) and attach to checkpoint data. Keep it simple — use node's crypto.createHash with 'sha256'.

### Tests to write first (`tests/checkpoint-enhanced.test.ts`)
1. Test `CheckpointData` serialization includes optional `stateSnapshot` and `stateHash` fields when set.
2. Run `sh test.sh` — expect failure (fields missing from interface).
3. Implement changes, re-run until green.

### Verification
- Read CheckpointModel.ts to verify new fields match design §3 spec.

---

## Task 5 — Real OllamaClient (Design §6)

**Problem:** `OllamaClient` is currently a mock that yields fake data. Needs real HTTP calls.

### Files to edit
- `src/llm-client/OllamaClient.ts` (~40 lines, keep each function small)

### Split into separate methods for readability:
1. `buildUrl(config)` — return `${baseUrl}/api/generate?stream=true`
2. `fetchResponse(url, body)` — use Node's built-in `fetch()` to POST JSON to Ollama API
3. `generateStream(context, config)` — async generator that yields each line from the HTTP response stream

### Design details to match:
- URL pattern: `{baseUrl}/api/generate?stream=true`
- Request body shape:
  ```json
  { "model": "<config.model>", "prompt": contextText, "system": systemPrompt }
  ```
- Response parsing: each line is `{"response":"...","done":false}` — yield only the `response` field as text chunks.

### Tests to write first (`tests/ollama-client.test.ts`)
1. Test `buildUrl()` produces the correct URL given baseUrl and model name.
2. Test that response parsing extracts only the `"response"` field from each SSE line (ignore `"done"`, etc.).
3. Run `sh test.sh` — expect failure (mock still returns fake data).
4. Implement real HTTP client, re-run until green.

### Verification
- Manually verify against a running Ollama instance if possible.

---

## Task 6 — Real LMStudioClient (Design §6)

**Problem:** Same issue as Task 5 but for the LM Studio provider.

### Files to edit
- `src/llm-client/LMStudioClient.ts` (~40 lines, mirror OllamaClient structure)

### Differences from Ollama:
- URL pattern: `{baseUrl}/v1/chat/completions?stream=true`
- Request body shape (OpenAI-compatible):
  ```json
  { "model": "<config.model>", "messages": [{ role:"user", content }], "stream": true }
  ```
- Response parsing: SSE format — lines starting with `data:` containing JSON with `choices[0].delta.content`.

### Tests to write first (`tests/lmstudio-client.test.ts`)
1. Test SSE parsing correctly extracts content chunks from `data:` lines with `choices[0].delta.content`.
2. Run `sh test.sh` — expect failure (mock still returns fake data).
3. Implement real HTTP client, re-run until green.

### Verification
- Manually verify against a running LM Studio instance if possible.

---

## Task 7 — Add missing settings to package.json (Design §5)

**Problem:** Several config fields from the design are not in `package.json`: `checkpointInterval`, `enableBrowser`, proper custom models for planner/coder/inline.

### Files to edit
- `package.json` (~10 new entries under configuration.properties)
- `src/settings/SettingsReader.ts` — read these new settings
- `src/config/AgentConfig.ts` — add matching fields to the interface and default config

### New schema entries:
```jsonc
"agent.checkpointInterval": { "type": "string", "default": "auto", ... },
"agent.enableBrowser": { "type": "boolean", "default": false, ... },
"agent.modelSelection.customModels.planner": { "type": ["string","null"], "default": null, ... },
"agent.modelSelection.customModels.coder":   { "type": ["string","null"], "default": null, ... },
"agent.modelSelection.customModels.inline":  { "type": ["string","null"], "default": null, ... },
```

### Tests to write first (`tests/settings-schema.test.ts`)
1. Test `readAgentConfig()` reads a new setting key and merges it into the config object.
2. Run `npm run compile` — expect type error for unknown field in AgentConfig.
3. Add fields to interface, re-compile until green.

### Verification
- Read `package.json`, `AgentConfig.ts`, and `SettingsReader.ts` together to confirm all three new settings are wired end-to-end.

---

## Task 8 — Fix ModelSelector to read all three overrides (Design §5)

**Problem:** Currently only has `customPlanner`; design says planner/coder/inline should be independent user-overridable fields.

### Files to edit
- `src/orchestrator/ModelSelector.ts` (~20 lines change)
- `src/config/AgentConfig.ts` — ensure the config interface matches package.json structure (task 7 will add these fields)

### Changes:
Add three optional override fields to ModelSelector constructor, then check them in order of precedence before falling back to auto-select:
```ts
selectFor(stepType): SelectedModel {
  if (!this._opts.autoSwitch) return this.selectOverride();
  
  // User override takes priority over heuristic.
  if (stepType === 'plan' && this._opts.customPlanner) return { model: this._opts.customPlanner };
  if ((stepType === 'code-gen' || stepType === 'refactor') && this._opts.customCoder) return { model: this._opts.customCoder };
  // ... inline case
  
  // Fall back to heuristic selection.
  switch (stepType) { ... }
}
```

### Tests to write first (`tests/model-selector.test.ts`) — update existing file
1. Test that when planner override is set, planning steps return it instead of `planner-heavy`.
2. Run `sh test.sh` — expect failure (selector doesn't use the new field).
3. Implement changes, re-run until green.

### Verification
- Read ModelSelector.ts to confirm precedence: user override → heuristic → default.

---

## Task 9 — Execute the plan loop in startPlan() (Design §6)

**Problem:** `startPlan()` creates steps, sets status to 'executing', and returns immediately. The orchestrator never calls `executeNextStep()` repeatedly until completion or failure.

### Files to edit
- `src/orchestrator/AgentOrchestrator.ts` — rewrite `startPlan()` (~30 lines)

### Changes:
```ts
async startPlan(taskDescription): Promise<void> {
  const plan = createPlan(id, taskDescription);
  
  // Step A — generate steps via LLM.
  await this.generateSteps(plan, taskDescription);
  
  // Step B — transition to executing state.
  plan.status = 'executing';
  this.currentPlan = plan;
  
  // Step C — loop: execute next pending step until done or stopped.
  while (this._running && plan.status === 'executing') {
    const result = await this.executeNextStep(plan);
    
    if (result.status === 'failed') {
      plan.status = 'failed';
      break;
    }
    
    // Check stop signal between steps.
    if (!this._running) break;
  }
  
  plan.status = this._running ? 'completed' : plan.status;
}
```

### Tests to write first (`tests/plan-loop.test.ts`)
1. Test `startPlan()` calls `executeNextStep()` repeatedly until all steps are done (no early return).
2. Run `sh test.sh` — expect failure (current implementation returns after generating steps).
3. Implement the loop, re-run until green.

### Verification
- Read the method to confirm it loops correctly and handles the stop flag.

---

## Task 10 — Wire StateManager into Orchestrator constructor (Design §9)

**Problem:** Extension.ts always passes undefined for stateManager, so orchestrator has no persistence layer in production.

### Files to edit
- `src/extension.ts` (~5 lines change)
- `src/orchestrator/AgentOrchestrator.ts` — update constructor type from `MockStateManager | null` to real `StateManager`

### Changes:
**In extension.ts:** Create a StateManager instance and pass it:
```ts
const stateDir = vscode.workspace.rootPath ?? '.';
const sm = new StateManager(stateDir);
orchestrator = new AgentOrchestrator(context, chatView, undefined, undefined, config, sm);
```

**In Orchestrator:** Change the type from `MockStateManager | null` to just use the real class. Remove MockStateManager references if tests can be updated separately.

### Tests to write first (`tests/extension-wiring.test.ts`)
1. Test that when `activate()` runs, the orchestrator constructor receives a non-null StateManager instance.
2. Run `sh test.sh` — expect failure (state manager is null in production).
3. Implement changes, re-run until green.

### Verification
- Read extension.ts to confirm StateManager is instantiated and passed.

---

## Task 11 — Playwright Browser Automation Tools (Design §ToolRegistry browser section)

**Problem:** `ToolRegistry` has stub methods (`navigateUrl`, `clickElement`, `fillInput`, `evaluateScript`) that just throw "Browser tools disabled". No real headless browser integration exists.

### Files to create/edit
- `src/tool-registry/BrowserEngine.ts` (~60 lines, split into small helpers)

### API surface
```ts
export class BrowserEngine {
  constructor(private _browserConfig: BrowserConfig) {}
  async navigateUrl(url: string): Promise<void>
  async clickElement(selector: string): Promise<void>
  async fillInput(selector: string, value: string): Promise<void>
  async evaluateScript(expression: string): Promise<unknown>
}
```

### Implementation approach (TDD first — write tests before code)
**Test file:** `tests/browser-engine.test.ts`
- Test `navigateUrl` validates URL format and stores it internally.
- Test `clickElement` throws descriptive error when browser not initialized.
- Test `fillInput` accepts valid CSS selectors.

Since Playwright is a heavy dependency, implement a **stub mode** first (no external deps) that records actions in memory and can be asserted against. Once tests pass, wrap with real Playwright calls gated behind an `if (_browserConfig.useRealBrowser)` flag.

### Changes
- Add optional `_engine: BrowserEngine | null` field to `ToolRegistry`.
- Wire browser config into ToolRegistry constructor (`_browserEnabled && _engine = new BrowserEngine(browserConfig)`).
- Each method in ToolRegistry delegates to `_engine` if enabled, otherwise throws "Browser tools disabled" as before.

### Verification (TDD)
1. Write test file `tests/browser-engine.test.ts`.
2. Run `sh test.sh` — tests should fail initially.
3. Implement `BrowserEngine`.
4. Run `sh test.sh` — all green.
5. Commit before moving on.

---

## Task 12 — Plan Regeneration Mid-Execution (Design §10, "Plan regeneration mid-execution if something fails")

**Problem:** `regenerateSteps()` exists in the orchestrator but has no caller and is never triggered from the UI or error paths.

### Files to edit
- `src/orchestrator/AgentOrchestrator.ts` (~25 lines)
- `src/ui/SidebarView.ts` — add "Regenerate Plan" button handler (~15 lines)

### Changes in Orchestrator
Wire up a public method that the UI can call:
```ts
async regenerateCurrentPlan(): Promise<Plan | null> {
  if (!this.currentPlan || this.currentPlan.status !== 'executing') return null;
  
  // Call LLM with completed steps + failure context.
  const plan = await this.regenerateSteps();
  if (plan) {
    this._chatView.show('Plan regenerated successfully.');
    try { this._chatView.showPlanOverview(plan); } catch {}
  } else {
    this._chatView.show('Regeneration failed — plan marked as failed.');
  }
  return plan;
}
```

### Changes in SidebarView
Add a command handler that calls `orchestrator.regenerateCurrentPlan()` and shows a message box with the result. This satisfies the design's "Change model for next step" flow, except for regeneration.

### Verification (TDD)
1. Write test: calling `regenerateSteps()` when plan status is not 'executing' returns null.
2. Run `sh test.sh` — fails.
3. Implement the public wrapper method.
4. Add a simple UI command in SidebarView.ts.
5. Commit before moving on.

---

## Task 13 — Sidebar Model Picker + "Change model for next step" (Design §§ Model Loading UX, §7)

**Problem:** No sidebar UI exists to let the user pick which model to use per step type. Design shows a list of available models with an active indicator and a button to change the current one.

### Files to edit
- `src/ui/SidebarView.ts` (~60 lines total, split into methods)
- `src/ui/model-utils.ts` — add method `selectModel(baseUrl: string, modelName: string): Promise<void>` that calls `/api/load` (Ollama) or updates config

### Implementation approach (TDD first)
**Test file:** `tests/sidebar-view.test.ts`

Write tests for:
- Constructor creates view with correct initial HTML.
- `render()` produces expected structure (model list + current model display).
- `changeModel(modelName)` calls the right API endpoint and refreshes.

### Changes
1. **SidebarView:** Create a webview panel that lists available models (from `fetchAvailableModels`) and shows which one is currently selected for each step type. Add a clickable element per model — clicking triggers `model-utils.ts` to set it as override in config.
2. **model-utils:** New function `selectModelForStep(type: StepType, modelName: string)` that updates the orchestrator's model selector options via a setter or event bus.

### Verification (TDD)
1. Write test file `tests/sidebar-view.test.ts`.
2. Run `sh test.sh` — fails.
3. Implement SidebarView + model-utils changes.
4. Register command in `package.json`: `aiclerk.showSidebar`.
5. Wire it into extension.ts activation commands.
6. Commit before moving on.

---

## Task 14 — Git-Based Checkpoint Recovery (Design §9, "Plan corruption → restore from last known-good checkpoint via git history")

**Problem:** No restoration logic exists when `agent-plan.json` is corrupted or missing. The design specifies restoring from the last good checkpoint using git history.

### Files to create/edit
- `src/state-manager/GitCheckpoint.ts` (~70 lines, split into helpers)

### Implementation approach (TDD first)
**Test file:** `tests/git-checkpoint.test.ts`

Write tests for:
- `hasGitRepo(dir)` returns true when `.git` directory exists.
- `listCommits(repoPath, filePath)` returns sorted commit hashes touching the given file.
- `restoreCheckpoint(repoPath, filePath, targetCommit)` reads blob at that commit and parses it.

### Changes in `GitCheckpoint.ts` — split into small functions:

1. `hasGitRepo(dir): boolean` — check if `.git` subdirectory exists.
2. `listCommits(repoPath: string, fileRelPath: string): Promise<string[]>` — run `git log --follow --pretty=format:%H -- <file>` and return commit hashes sorted newest-first.
3. `getBlobContent(repoPath: string, commitHash: string, fileRelPath: string): Promise<string | null>` — run `git show "${commitHash}:${fileRelPath}"`.
4. `restoreCheckpoint(dir: string, planFile: string, checkpointFile: string): Promise<{plan?: Plan; checkpoint?: CheckpointData} | null>` — walk commits from newest to oldest, try loading each one, return first valid parse.

### Changes in StateManager
Add a new method `recoverFromGit()`:
```ts
async recoverFromGit(): Promise<RecoveryResult> {
  const git = new GitCheckpoint();
  if (!git.hasGitRepo(this._dir)) {
    return { success: false, reason: 'no git repo' };
  }
  const result = await git.restoreCheckpoint(
    this._dir, PlanModel.PLAN_FILE, CheckpointModel.CP_FILE,
  );
  // Load and return parsed plan + checkpoint.
}
```

### Verification (TDD)
1. Write test file `tests/git-checkpoint.test.ts`.
2. Run `sh test.sh` — fails.
3. Implement `GitCheckpoint` class with small methods.
4. Wire into StateManager as a new public method.
5. Commit before moving on.

---

## Task 15 — Context Pruning for Long Plans (Design §7, "Context pruning for very long plans (>10 steps)")

**Problem:** `ContextBuilder` loads all recent artifacts but has no strategy to trim the plan summary when a plan has more than ~10 completed steps. The design calls out this as an evolution point and needs basic implementation.

### Files to edit
- `src/context-builder/ContextBuilder.ts` (~30 lines change)
- `src/state-manager/PlanModel.ts` — add optional `prunedSummary: string` field to Plan (optional, for backward compatibility with JSON files)

### Implementation approach (TDD first)
**Test file:** `tests/context-pruning.test.ts`

Write tests for:
- When plan has ≤10 completed steps, context includes all of them.
- When plan has >10 completed steps, only the last 5 are included verbatim; earlier ones are replaced with a summary line like "Steps 0-4: (skipped — see artifacts)".
- The pruning threshold is configurable via `ContextOptions.maxDetailedSummarySteps`.

### Changes in ContextBuilder.ts

Add a helper method (~20 lines):
```ts
function buildSummarizedHistory(plan: Plan, limit: number): string[] {
  const completed = plan.steps.filter(s => s.status === 'done');
  if (completed.length <= limit) return completed.map(stepToSummaryLine);
  
  // Prune older steps into a compact summary.
  const recent = completed.slice(-limit);
  const prunedCount = completed.length - limit;
  const lines: string[] = [];
  
  if (prunedCount > 0) {
    const firstIndex = completed[0].index;
    lines.push(`[Pruned] Steps ${firstIndex}–${completed[prunedCount - 1].index}: ${prunedCount} steps completed — artifacts available in workspace.`);
  }
  
  for (const s of recent) {
    lines.push(stepToSummaryLine(s));
  }
  return lines;
}
```

Then call this instead of the direct loop over all completed steps. Add `maxDetailedSummarySteps` to `ContextOptions`.

### Verification (TDD)
1. Write test file `tests/context-pruning.test.ts`.
2. Run `sh test.sh` — fails as expected (pruning logic missing).
3. Implement pruning in ContextBuilder.
4. Run `sh test.sh` — all green.
5. Commit before moving on.

---

## Suggested Session Order

| Session | Tasks | Why this order? |
|---------|-------|-----------------|
| 1 | Task 1 (wire context) + Task 9 (plan loop) | Core execution flow — without these nothing actually runs |
| 2 | Task 2 (write artifacts) + Task 4 (checkpoint snapshot) | Persistence layer |
| 3 | Task 3 (StateStore) + Task 5 (OllamaClient real impl) | KV store + first LLM backend |
| 4 | Task 6 (LMStudioClient) + Task 7 (settings schema) + Task 8 (model selector fix) | Second provider + config polish |
| 5 | Task 10 (wire StateManager in extension.ts) | Final integration glue |
| 6 | Task 12 (plan regeneration) + Task 13 (sidebar model picker) | UI layer enhancements |
| 7 | Task 14 (git checkpoint recovery) + Task 15 (context pruning) | Resilience & scaling features |
| 8 | Task 11 (browser automation tools) | Optional-heavy — Playwright deps are large, stub mode first |

Each session should: **write tests first**, compile, run `sh test.sh` until all green, commit. The next session can pick up where the previous left off cleanly.

---

## Global TDD Rules for This Plan

1. **Write the failing test before writing any implementation.** Every new file or method must have a corresponding `.test.ts` file in the `tests/` directory.
2. **One assertion per test case.** Keep tests small and focused — if you need two assertions, split them into two functions.
3. **Use the existing test runner pattern** from `tests/test-runner.ts`. Look at how other tests are structured (e.g., `context-builder.test.ts`, `orchestrator.test.ts`) and follow that exact style.
4. **No `.skip()` or `describe.skip()` in commits.** If a test is hard to write, document the blocker as a comment above it and move on — don't leave skipped tests in main.
5. **After writing each task's tests**, run `sh test.sh` once before implementing code (it should fail). After implementation, run again until all green. Then commit.
6. **Keep methods ≤30 lines.** If a function is longer, split it into helper functions with descriptive names and move helpers to the bottom of the file.
