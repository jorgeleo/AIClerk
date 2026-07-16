# Implementation Plan — Coding Agent VS Code Extension

## Meta-Instructions for the AI Agent Executing This Plan

1. **Read ONE task at a time.** Do not attempt multiple tasks in parallel.
2. **Execute TDD strictly:** Write tests first, run them (expect failure), write minimal code to pass, run again (expect success).
3. **Keep functions/methods ≤ 30 lines.** If longer, split it.
4. **Use only TypeScript, no external dependencies beyond vscode package.** We'll add ollama/lm-studio clients later when they're ready.
5. **When stuck on a task, explain what you tried and why before asking for help.** Don't silently skip validation steps.
6. **Save progress to `IMPLEMENTATION_STATUS.md`** after every completed task so we can resume in the next session.

## Project Setup (Session 1)

### Task 0.1: Initialize VS Code Extension Skeleton
- Create folder structure from design doc section 9
- Run `npm init` and add dev dependencies (`@types/vscode`, `typescript`)
- Write basic `extension.ts` with activate() stub returning void
- **Validation:** `tsc --noEmit` passes. VS Code "Reload Window" doesn't crash.

### Task 0.2: Add Extension Manifest (package.json)
- Register commands `/agent start`, `/agent stop`
- Define settings schema for modelProvider, modelSelection
- Create sidebar view container in contributes.viewsWelcome
- **Validation:** `vsce package` succeeds. Settings appear in VS Code preferences UI.

### Task 0.3: Add Basic Chat WebView Skeleton
- Create `src/ui/ChatWebView.ts` with placeholder content
- Wire it to the extension so a command opens it
- **Validation:** Command palette → "Open Agent Chat" shows panel with static text.

## Core Data Models (Session 2)

### Task 1.1: Write Tests for Plan Model
- `tests/plan.test.ts` — Test Plan interface and factory function
- Create empty model file, write failing tests
- **Validation:** All plan-related tests pass after implementing the stubs.

### Task 1.2: Implement Plan Model (≤30 lines per method)
- Write minimal Plan class with fields from design doc section 2
- `createPlan(id, description)` factory function
- `getPendingStep()` returns first step with status === 'pending'
- **Validation:** Tests pass. Manual inspection of code shows all methods ≤ 30 lines.

### Task 1.3: Write Tests for Checkpoint Model
- `tests/checkpoint.test.ts` — Test checkpoint create/serialize/deserialize
- Create empty model file, write failing tests
- **Validation:** All checkpoint tests pass after implementing the stubs.

### Task 1.4: Implement Checkpoint Model
- `Checkpoint.create(planId, stepIndex)` factory
- `toJSON()` and `fromJSON(json)` for persistence
- **Validation:** Round-trip serialize/deserialize test passes. Methods ≤ 30 lines.

## State Manager (Session 3)

### Task 2.1: Write Tests for File I/O Helpers
- `tests/file-io.test.ts` — Test readFile, writeFile, ensureDir using fs-extra or native fs
- Create empty file, write failing tests
- **Validation:** All file helper tests pass after implementing stubs.

### Task 2.2: Implement State Manager (StateManager class)
- Methods: loadPlan(), savePlan(), loadCheckpoint(), saveCheckpoint()
- Each method ≤ 30 lines, calls file helpers from Task 2.1
- **Validation:** Tests pass. Can persist and reload Plan + Checkpoint objects to disk.

### Task 2.3: Write Integration Test for State Round-Trip
- `tests/state-integration.test.ts` — Create plan → save → load → verify identity
- One test, one expectation
- **Validation:** Single integration test passes end-to-end.

## LLM Client Abstraction (Session 4)

### Task 3.1: Write Tests for LLMClient Interface
- `tests/llm-client.test.ts` — Mock-based tests for interface contract
- Define empty interface, write failing mock tests
- **Validation:** All interface-contract tests pass after implementing stubs.

### Task 3.2: Implement LLMClient Factory (LLMClientFactory)
- `create(provider, config)` returns OllamaClient or LMStudioClient
- Each client class implements the same interface from Task 3.1
- **Validation:** Tests verify both branches return objects with correct methods. Methods ≤ 30 lines each.

### Task 3.3: Write Tests for Context Builder (ContextBuilder)
- `tests/context-builder.test.ts` — Test buildContext() returns expected structure given plan + step
- Empty file, write failing tests first
- **Validation:** All context-building tests pass after implementation.

### Task 3.4: Implement ContextBuilder
- Method `buildContext(plan, stepIndex): string[]` returns array of message objects
- Keeps only recent artifacts (configurable via settings)
- **Validation:** Tests verify artifact inclusion/exclusion logic. Methods ≤ 30 lines each.

## Model Selector (Session 5)

### Task 4.1: Write Tests for ModelSelector Strategy
- `tests/model-selector.test.ts` — Test that planner steps select heavy model, coder steps select light model
- Empty file, write failing tests first
- **Validation:** All selection-strategy tests pass after implementation.

### Task 4.2: Implement ModelSelector
- `selectFor(step): SelectedModel` — uses heuristics from design doc section 6
- Respects user override from settings
- **Validation:** Tests verify correct model selected per step type and when overridden. Methods ≤ 30 lines each.

## Orchestrator (Session 6)

### Task 5.1: Write Tests for Orchestrator State Machine
- `tests/orchestrator.test.ts` — Test that executeNextStep() advances plan state correctly
- Mock LLMClient and StateManager, verify orchestration logic
- **Validation:** All orchestration tests pass after implementation.

### Task 5.2: Implement AgentOrchestrator (core loop)
- Method `executeNextStep(plan): PlanExecutionResult` orchestrates the full pipeline
- Calls modelSelector → contextBuilder → llmClient → parse response → stateManager.updatePlan()
- **Validation:** Integration-style tests pass with mocked dependencies. Methods ≤ 30 lines each.

### Task 5.3: Write Tests for Response Parser (parseAgentResponse)
- `tests/response-parser.test.ts` — Test parsing of JSON artifacts from model output
- Handle malformed output gracefully
- **Validation:** All parse tests pass including edge cases (empty string, invalid JSON). Methods ≤ 30 lines each.

## UI Integration (Session 7)

### Task 6.1: Wire Chat Panel to Orchestrator
- Modify `ChatWebView.ts` so the panel calls `orchestrator.executeNextStep()` when user sends a message
- Display plan progress and step results in real-time
- **Validation:** User can type a start command, see chat response appear with correct artifact path.

### Task 6.2: Add Sidebar View for Model Selection
- Create `src/ui/SidebarView.ts` showing loaded models from Ollama/LM Studio
- Allow user to click and change active model per step
- **Validation:** Sidebar displays model list, clicking changes setting, next orchestrator call uses new model.

### Task 6.3: Implement Inline Completion Provider (minimal)
- `src/ui/InlineCompletionProvider.ts` — returns one suggestion based on cursor position + surrounding code
- Uses getFastModel() for speed
- **Validation:** Tab while typing triggers ghost text suggestion. Accepting writes to file.

## Final Polish & Release Prep (Session 8)

### Task 7.1: Add Error Handling Throughout
- Wrap orchestrator loop in try/catch, log errors to VS Code output channel
- Graceful degradation on timeout/failure
- **Validation:** If model returns error or times out, extension doesn't crash and shows warning in chat panel.

### Task 7.2: Write README.md
- Setup instructions (install Ollama/LM Studio, configure settings)
- Usage guide (/agent start, inline completion, sidebar)
- **Validation:** Reader can follow setup steps without asking for clarification.

### Task 7.3: Final Integration Test
- `tests/final-integration.test.ts` — End-to-end: create plan → execute 2 steps → verify artifacts exist on disk
- **Validation:** Single test passes with real (mocked) LLM calls returning structured JSON responses.
