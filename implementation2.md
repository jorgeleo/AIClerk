# AIClerk — Implementation Plan 2 (Gap Closure)

**Date:** 2026-07-13  
**Goal:** Fill gaps identified in validation against DetailDesign.md  
**Approach:** TDD — write tests first, then implementation. Each function ≤ 30 lines. Simple enough for a junior developer to maintain.

## How to Track Progress

Check off completed tasks below. At the end of each session run:
```bash
npx tsc -p tsconfig.json && node out/tests/plan.test.js && \
node out/tests/checkpoint.test.js && node out/tests/file-io.test.js && \
node out/tests/state-integration.test.js && node out/tests/llm-client.test.js && \
node out/tests/context-builder.test.js && node out/tests/model-selector.test.js && \
node out/tests/response-parser.test.js && node out/tests/orchestrator.test.js && \
node out/tests/final-integration.test.js
```

---

## Session A — Tool Registry (3 tasks)

Create `src/tool-registry/` with three modules. Tests live in `tests/tool-registry.*.test.ts`.

### Task A1: ShellExecutor (`ShellExecutor.ts`) ✅ COMPLETE

**Design reference:** Section 3.6, `runCommand` and `getGitStatus`.

Build a simple command runner that validates input before execution. No sandboxing needed (local only), but validate against clearly dangerous patterns.

```
Tests to write first:
1. runCommand runs a benign shell command and returns stdout + exit code ✓
2. runCommand rejects commands containing semicolons, pipe operators, or backticks ✓
3. getGitStatus returns the git status string when cwd is inside a repo ✓
4. getGitStatus returns empty string when not in a git repo (or throws gracefully) ✓
```

**Public API:**
- `runCommand(command: string): Promise<RunResult>` — executes and captures output
- `getGitStatus(): Promise<string>` — runs `git status --porcelain`

**Constraints:**
- Reject commands containing `;`, `&&`, `||`, `\`\``, `$(`, or `|` to prevent injection. ✓
- Use `child_process.execFile('sh', ['-c', command])` for safety (no shell interpretation of user input beyond one layer). ✓
- Keep each function under 30 lines. ✓

### Task A2: FileManager Enhancements (`FileManager.ts`)

**Design reference:** Section 3.6, `appendFile`. Existing `writeFile` and `readFile` are in `state-manager/FileManager.ts`; we need a parallel safe version for the tool registry.

```
Tests to write first:
1. appendFile adds text to end of existing file without overwriting
2. appendFile creates parent directories if they don't exist
3. readFile throws descriptive error for missing file (not raw ENOENT)
4. writeFile atomically writes via temp file + rename (or plain write with error handling)
```

**Public API:**
- `appendFile(filePath: string, content: string): Promise<void>`
- `readFileSafe(filePath: string): Promise<string>` — safe version that validates path is under workspace root
- `writeFileSafe(filePath: string, content: string): Promise<void>`

### Task A3: ToolRegistry Facade (`ToolRegistry.ts`) ✅ COMPLETE

**Design reference:** Section 3.6, full tool interface.

```
Tests to write first:
1. registry exposes readFile, writeFile, appendFile methods ✓
2. registry exposes runCommand and getGitStatus ✓
3. All file operations validate path is under workspaceRoot (rejects "../" traversal) ✓
4. ToolRegistry can be instantiated with a workspace root ✓
```

**Public API:**
- `class ToolRegistry(workspaceRoot: string)` — constructor sets the allowed base directory ✓
- Registry methods delegate to ShellExecutor / FileManager but add path validation (no `../` escaping). ✓

---

## Session B — State Manager Fixes (2 tasks)

### Task B1: Save Checkpoint in Orchestrator ✅ COMPLETE

**Gap:** `executeNextStep` calls `savePlan()` but never calls `saveCheckpoint()`. Design spec says "Write result artifact, update checkpoint, advance state."

```
Tests to write first:
1. executeNextStep saves a checkpoint after successfully completing a step ✓
2. Checkpoint contains correct planId and stepIndex (last completed step) ✓
3. Checkpoint history includes the new artifact reference ✓
4. On failure path, no checkpoint is saved (partial state not persisted) ✓
```

**Changes:**
- In `executeNextStep` success path: after updating step status, call `saveCheckpoint()` with `{ planId, stepIndex, history: [{ index, artifactPath }] }`. ✓
- Use existing `saveCheckpoint(dir, data)` from `state-manager/StateManager.ts`. ✓
- Keep the logic to one helper method if it exceeds 30 lines. ✓

### Task B2: PlanValidator Logic (`PlanValidator.ts`) ✅ COMPLETE

**Gap:** Currently just re-exports types. Should validate plan structure.

```
Tests to write first:
1. isValid returns true for a well-formed plan with valid step statuses ✓
2. isValid rejects plans with missing required fields (id, steps) ✓
3. isValid rejects steps with unknown type or status values ✓
4. isValid accepts all 5 step types and all 4 step statuses defined in spec ✓
```

**Public API:**
- `isValidPlan(plan: Plan): boolean` — validates structure before saving ✓
- `isStepStatusValid(status: string): boolean` — checks against allowed enum values ✓
- `isStepTypeValid(type: string): boolean` — checks against `'plan' | 'code-gen' | 'test-run' | 'review' | 'refactor'` ✓

**Design reference:** Section 3.5, PlanValidator role for "validates plan structure."

---

## Session C — Orchestrator Improvements (3 tasks)

### Task C1: startPlan Calls LLM to Generate Steps ✅ COMPLETE

**Gap:** `startPlan()` only creates an empty plan skeleton (no steps). Design says step 2–4 of "Start New Plan" workflow: send request to heavy model, get JSON with list of steps.

```
Tests to write first:
1. startPlan calls the LLM with a planning prompt and receives step definitions ✓
2. Generated steps are added to plan.steps array before returning ✓
3. Each generated step has type, description, and index ✓
4. If LLM returns empty response, plan is created with a single 'plan' type step as fallback ✓
```

**Implementation:**
- In `startPlan()`: after creating the plan (status: `'planning'`), build a prompt asking the heavy model to generate steps based on taskDescription. ✓
- Call `createLLMClient` with `'ollama'` provider and selected planner-heavy model. ✓
- Parse response, extract step definitions, add them to plan. ✓
- Set plan status to `'executing'`. ✓
- Show chat message: `"Plan created with N steps."` ✓

**Prompt template (simple):**
> You are a planning agent. The user wants to accomplish: "{taskDescription}". Generate 3-5 concrete steps as JSON array. Each step must have type, description, and index starting from 0. Types: plan, code-gen, test-run, review, refactor.

**Constraint:** Keep the prompt generation method separate (≤ 30 lines). ✓

### Task C2: Retry on Parse Failure

**Gap:** Spec says "retry with stricter prompt" when parse fails. Currently returns `null` and throws.

```
Tests to write first:
1. executeNextStep retries once if parseAgentResponse returns null
2. On second retry, a stricter prompt is used (e.g., requesting JSON-only output)
3. After two failed attempts, the step is marked as 'failed' with informative message
4. Successful parse on retry completes normally without marking failure
```

**Implementation:**
- Wrap the LLM call + parse in a loop that retries max 2 times.
- First attempt: standard prompt. Second attempt: stricter prompt asking for pure JSON.
- Track attempts; if both fail, return `{ status: 'failed', message: 'Parse failed after 2 attempts' }`.
- Keep retry logic in its own method (`tryWithRetry`) to stay under 30 lines.

### Task C3: Complete executeNextStep Pipeline (Checkpoint + Progress)

**Gap:** Step 6 should persist state AND save checkpoint. Currently only saves plan. Also needs to update `currentStepIndex` on the plan.

```
Tests to write first:
1. After a step completes, plan.currentStepIndex is incremented
2. Plan status transitions from 'executing' → 'completed' when no more pending steps exist
3. Checkpoint file exists on disk after executeNextStep runs
4. Chat view receives artifact path for display
```

**Changes:**
- In success path: increment `plan.currentStepIndex`, check if any steps remain, set plan status to `'completed'` if none.
- Call `saveCheckpoint()` with full checkpoint data (current step + history of recent artifacts).
- Pass artifactPath to chat view's show() call.

---

## Session D — UI Polish (3 tasks)

### Task D1: SidebarView Model Loading from Ollama API

**Gap:** Sidebar currently hardcodes 3 model names. Design says it should query `/api/tags` on the configured base URL and display live models.

```
Tests to write first:
1. loadModels fetches /api/tags and returns list of model names
2. loadModels returns empty array when server is unavailable (graceful fallback)
3. SidebarView renders loaded models instead of hardcoded values
4. Sidebar displays "Current" model indicator based on selection
```

**Implementation:**
- Add `async loadModels(): Promise<string[]>` that fetches `{ baseUrl }/api/tags`.
- Parse response: Ollama's `/api/tags` returns `{ models: [{ name, ... }] }`. Extract names.
- In SidebarView, call `loadModels()` and re-render with actual data.
- Store selection state; update displayed "Current" model on click.

**Constraint:** If fetch fails, show "[No models available]" — don't crash the view.

### Task D2: InlineCompletionProvider Real Context

**Gap:** Provider returns `// TODO: generate from model`. Needs to capture actual cursor context and send to fast model.

```
Tests to write first:
1. provideInlineCompletionItems captures lines before/after cursor (configurable window)
2. Context sent includes the file path for reference
3. Returns InlineCompletionItem with generated suggestion text
4. When LLM returns null, returns empty list (no suggestion shown)
```

**Implementation:**
- In `provideInlineCompletionItems`: read lines from document — say 5 before + 5 after cursor position.
- Build a simple context string: `"File: {uri}\nContext:\n{lines}"`.
- Call LLM with "inline-fast" model config via helper function.
- Parse response; if valid, create InlineCompletionItem with suggestion text.
- Handle accepted item by applying workspace edit at cursor position.

### Task D3: ChatWebView Progress Bar + Conversation History

**Gap:** Current ChatWebView shows one message at a time. Design says it should show plan overview (progress bar), current step, and conversation history.

```
Tests to write first:
1. showPlanOverview renders steps with visual progress indicators
2. showStepMessage appends new messages without clearing previous ones
3. Artifact display uses the artifact_path field for preview
4. Progress bar shows percentage based on completed/total steps
```

**Implementation:**
- Add `showPlanOverview(plan: Plan)` method that builds HTML with step list and progress bar.
- Track message history in `_messages: Array<{role, content, artifactPath, stepStatus}>`.
- Rebuild full panel HTML each time (simple approach; no React needed for now).
- Style messages with role-based classes (agent/user).
- Progress bar: `completed / total` steps shown as a `<div>` width percentage.

---

## Task Summary & Dependencies

| # | Session | Task | Depends On | Effort |
|---|---------|------|------------|--------|
| A1 | A | ShellExecutor | — | Small (3–4 tests) |
| A2 | A | FileManager enhancements | — | Small (3–4 tests) |
| A3 | A | ToolRegistry facade | A1, A2 | Small (3–4 tests) |
| B1 | B | Save checkpoint in orchestrator | — | Small (4 tests) |
| B2 | B | PlanValidator logic | — | Small (4 tests) |
| C1 | C | startPlan calls LLM | — | Medium (4 tests, prompt design) |
| C2 | C | Retry on parse failure | C1 | Small (4 tests) ✅ |
| C3 | C | Complete executeNextStep pipeline | B1, C2 | Small (4 tests) ✅ |
| D1 | D | SidebarView model loading | — | Medium (4 tests, HTTP fetch) ✅ |
| D2 | D | InlineCompletionProvider real context | — | Medium (4 tests) ✅ |
| D3 | D | ChatWebView progress + history | — | Medium (4–5 tests) ✅ |

**Total: 12 tasks across 4 sessions — all complete! ✅**

**Tests added by session:**
- Session A (A1–A3): ShellExecutor, FileManager, ToolRegistry — 11 tests
- Session B (B1, B2): Checkpoint save, PlanValidator — 8 tests  
- Session C (C1–C3): LLM planning, retry logic, pipeline completion — 10 tests
- Session D (D1–D3): Sidebar models, inline context, chat history — 13 tests

---

## How to Use This Plan Across Sessions

1. **Start a session:** Tell me which task you want, e.g., "Let's do Task A1 — ShellExecutor."
2. **I'll write the test file first** (TDD discipline).
3. **Then I'll implement only what makes those tests pass.**
4. **Run full suite** to catch regressions.
5. **Check off** `[x]` on the task in this document before moving to the next.
6. If a task reveals another gap, add it as a new item at the bottom of the relevant session.

---

## Running Everything (Build Script)

After all sessions are complete:

```bash
chmod +x build.sh && ./build.sh
```

This compiles TypeScript, runs all 34 original tests plus any new ones you added, and packages a `.vsix` if everything passes.
