# Coding Agent VS Code Extension — Design Document

## 1. System Overview

A lightweight VS Code extension that runs a structured planning agent over local codebases using Ollama or LM Studio as inference backend. The extension itself is <50MB of memory overhead (no bundled model), delegates all inference to external servers, and provides two user-facing interfaces:
- **Chat Panel** — conversation with explicit checkpoint/plan progress tracking
- **Inline Completion Provider** — real-time code suggestions while editing

## 2. Data Models

### Plan Structure (`agent-plan.json`)
```jsonc
{
  "id": "uuid",
  "created_at": "iso-timestamp",
  "status": "planning|executing|completed|failed",
  "task_description": "string",
  "current_step_index": 0,
  "steps": [
    {
      "index": 0,
      "type": "plan|code-gen|test-run|review|refactor",
      "description": "what needs to happen",
      "status": "pending|in-progress|done|failed",
      "model_hint": "planner-heavy | coder-light | inline-fast",  // which model works best
      "artifact_path": null,        // path in workspace where output goes
      "result_summary": "",         // what happened
      "start_time": null,           // when execution started
      "end_time": null              // when it finished
    }
  ],
  "metadata": {
    "workspace_uri": "/path/to/project",
    "last_checkpoint_hash": "sha256-of-files"
  }
}
```

### Checkpoint Structure (`agent-checkpoint.json`)
```jsonc
{
  "plan_id": "uuid",
  "step_index": 3,                  // last completed step (0-indexed)
  "active_context": {               // summary of what's happening now
    "current_step_description": "...",
    "recent_artifacts_hash": "sha256"
  },
  "history": [                      // recent artifacts for context
    {"index": 1, "artifact_path": "artifacts/step_1.diff"},
    {"index": 2, "artifact_path": "artifacts/step_2.test-output.txt"}
  ],
  "state_snapshot": {               // key-value state at this checkpoint
    "current_file": "...",          // last edited file (for context restoration)
    "variables": {                  // arbitrary KV store for step-to-step data
      "last_commit_sha": "abc123"
    }
  },
  "state_hash": "sha256-of-state-dir"  // quick integrity check on state/ dir
}
```

### State Store (`state/` directory)
A filesystem-native key-value store for variables the agent needs to track across steps. Files live in `state/<key>.json`.

**File format:**
```jsonc
{
  "value": "<any JSON serializable value>",
  "updated_at": "iso-timestamp",
  "version": 1
}
```

**Access patterns:**
- **Read:** `GET state/<key>` — returns the current value for the next step's context.
- **Write:** `PUT state/<key>` — overwrites with new value and increment version.
- **List:** `GET state/` — lists all keys (glob *.json).

**Use cases in agent loop:**
- Track which files have been modified across steps (`state/modified_files.json`)
- Store intermediate results that persist between planning phases (`state/planning_results.json`)
- Remember the last checkpoint position for resume-on-crash recovery

### Agent State Machine
```
[planning] → [executing: step_0] → [executing: step_1] → ... → [completed] | [failed]
```

## 3. Core Components

### Orchestrator (`AgentOrchestrator`)
The central loop controller. Manages plan execution, checkpoint persistence, and model selection per step.

**Responsibilities:**
- Parse `agent-plan.json` to find next pending step
- Build context for each step (plan summary + recent artifacts)
- Select appropriate model based on `model_hint` in the step metadata
- Dispatch to LLM client and parse response
- Write result artifact, update checkpoint, advance state

**Key method:**
```typescript
async executeNextStep(plan: Plan): Promise<PlanExecutionResult> {
  const nextStep = plan.steps.find(s => s.status === 'pending');
  
  // Select model for this step type
  const modelConfig = this.modelSelector.selectFor(nextStep);
  
  // Build context (avoid bloating memory)
  const context = await this.contextBuilder.buildContext(plan, nextStep.index);
  
  // Call LLM client with selected model
  const response = await this.llmClient.generate(context, { model: modelConfig });
  
  // Parse structured output from response
  const result = parseAgentResponse(response);
  
  // Write artifact, update plan state, save checkpoint
  await this.stateManager.updatePlan(plan, nextStep.index, result);
  
  return result;
}
```

### Model Selector (`ModelSelector`)
Decides which model to use per step. Uses heuristics based on step type and user config.

**Strategy:**
- `planning` steps → heavy model (32B+) for reasoning quality
- `code-gen` steps → coder-focused model (7B) 
- `test-run`/`review` steps → lighter model (8B)
- Inline edits → fastest model possible (3B)

**User-overridable:** User can manually pick a model in UI, which overrides heuristics for all subsequent steps.

### LLM Client Factory (`LLMClientFactory`)
Creates provider-specific clients based on configuration:

```typescript
interface LLMClient {
  // Standardized interface across providers
  generateStream(context: Context): AsyncIterator<string>;
  
  // Provider-specific config access
  getConfig(): ModelConfig;
}

class OllamaClient implements LLMClient { /* POST /api/generate */ }
class LMStudioClient implements LLMClient { /* POST /v1/chat/completions */ }
```

**Factory pattern:**
```typescript
function createLLMClient(config: ModelConfig): LLMClient {
  switch (config.provider) {
    case 'ollama': return new OllamaClient(config);
    case 'lm-studio': return new LMStudioClient(config);
    default: throw new Error(`Unknown provider: ${config.provider}`);
  }
}
```

### Context Builder (`ContextBuilder`)
Assembles prompt for each step without loading unnecessary content into memory.

**Strategy:**
- Load only recent artifacts (last N steps)
- Keep plan summary as a few sentences, not full JSON
- Strip whitespace from old files if referenced
- Never load entire workspace; reference paths instead when appropriate

### State Manager (`StateManager`)
Handles persistence of checkpoints and artifact writes.

**Responsibilities:**
- Load/save `agent-checkpoint.json` on each step completion
- Write result artifacts to `artifacts/step_${index}.txt` or `.diff`
- Update plan JSON in place
- Maintain file integrity (atomic writes) for checkpoint safety

### State Store (`StateStore`)
Manages the filesystem-native key-value store in `state/`. Read by ContextBuilder to inject relevant variables into prompts; written by Orchestrator after steps that produce stateful outputs.

**Key methods:**
```typescript
class StateStore {
  get(key: string): Promise<unknown>;         // read value or null
  set(key: string, value: unknown): void;     // write + version bump
  delete(key: string): void;                  // remove key file
  list(): Promise<string[]>;                  // all keys in state/
  snapshot(): StateSnapshot;                  // full dir → {keys[], hash}
  restore(snapshot: StateSnapshot): void;     // reconstruct from checkpoint
}
```

### Tool Registry (`ToolRegistry`)
Executes filesystem operations, shell commands, and browser automation.

**Current tool set:**
```typescript
interface Tools {
  readFile: (path: string) => Promise<string>;      // workspace-relative path
  writeFile: (path: string, content: string) => Promise<void>;
  appendFile: (path: string, content: string) => Promise<void>;
  runCommand: (command: string) => Promise<RunResult>;
  getGitStatus: () => Promise<string>;
  
  // Browser automation (optional — gated by config flag)
  navigateUrl: (url: string) => Promise<void>;       // open page in headless browser
  clickElement: (selector: string) => Promise<void>;  // interact with DOM element
  fillInput: (selector: string, value: string) => void;
  evaluateScript: (expression: string) => Promise<unknown>;
}
```

**Browser integration:** Uses a headless browser engine (e.g., Playwright). Enabled only when `agent.enableBrowser` is true in settings. Browser tool runs isolated from workspace filesystem — no file access unless explicitly granted via additional tools.

**Security note:** No sandboxing since we're local. Input validation on commands only — no regex injection of arbitrary code. For `runCommand`, validate against a whitelist if needed, but generally trust user's own system since it's their machine running locally. Browser tool runs with restricted permissions (no file writes unless explicitly enabled).

## 4. UI Layer

### Chat Panel (`ChatWebView`)
Standard VS Code Webview panel. Shows:
- Plan overview (steps as progress bar)
- Current step being executed
- Artifact previews when available
- Conversation history with the agent

**Message format:**
```json
{
  "role": "agent", 
  "content": "Writing step 4 of plan...",
  "artifact_path": null,
  "step_status": "in-progress"  // pending | in-progress | done | failed
}
```

### Inline Completion Provider
When user types and hits Tab:
1. Trigger inline completion request to VS Code
2. Send current code + brief context to `getFastModel()`
3. Return suggestions as ghost text
4. If accepted, write to file via workspace edits

**Key difference from Aider:** This isn't "I'll fix your whole file" — it's "here's what I think you're trying to type next." Much lighter weight per request.

## 5. Configuration Flow

### Settings (package.json)
```jsonc
{
  "agent": {
    "modelProvider": {
      "type": "ollama",           // ollama | lm-studio
      "baseUrl": "http://localhost:11434",
      "defaultModel": "qwen2.5-coder:7b"
    },
    
    // Model selection strategy per step type
    "modelSelection": {
      "autoSwitch": true,         // pick best model per step
      "customModels": {           // override default selections
        "planner": null,          // null = use auto-selected heavy model
        "coder": null,            // null = use auto-selected coder model
        "inline": null            // null = use fastest available
      }
    },
    
    // Step configuration
    "maxStepsPerPlan": 20,        // safety cap
    "contextWindowTokens": 8196,  // max tokens for LLM context
    "checkpointInterval": "auto"  // save after every step
    
    // Artifact management
    "artifactStoragePath": "./artifacts",       // relative to workspace
    
    // State store
    "stateStoreEnabled": true,                  // enable state/ directory for KV persistence
    
    // Browser tool (optional — requires headless browser)
    "enableBrowser": false                      // set true when browser automation is needed
  }
}
```

### Model Loading UX
In the extension's sidebar:
```
Models (Ollama)
─────────────
● qwen2.5-coder:7b     [active]   ← currently loaded in Ollama
○ codestral:latest      [unused]
○ llama-3.1:8b          [unused]

Current Step Model: coder-light (auto-selected)
[Change model for next step →]  // lets user pick a different model
```

**Mechanism:** Extension calls `/api/load` on Ollama or sets the `model` parameter in LM Studio requests. The inference server handles loading/unloading from GPU memory automatically. No extension restart needed.

## 6. Key Workflows

### Start New Plan
1. User types `/agent start "Build a data pipeline with DVC"`
2. Extension sends plan creation request to LLM (heavy model)
3. LLM returns JSON: list of steps, each step has description + type
4. Extension writes `agent-plan.json` and `checkpoints.json`
5. Chat panel shows the plan as a progress tracker

### Execute Plan Iteration
1. Orchestrator reads checkpoint → finds next pending step
2. ContextBuilder builds prompt (plan summary + recent artifacts)
3. ModelSelector picks model for this step type
4. LLMClient sends request with selected model
5. Response streamed to chat panel in real-time
6. Parser extracts result → writes artifact
7. StateManager updates checkpoint, advances plan state

### Inline Editing Flow
1. User types code → Tab triggers inline completion
2. Extension captures current cursor position + surrounding context
3. Sends snippet to `getFastModel()` (lightweight model)
4. Returns top N suggestions as ghost text
5. User accepts/rejects via standard VS Code flow

### Model Switching
1. User clicks "Change model for next step" in sidebar
2. Extension shows available models from Ollama/LM Studio
3. User picks new model → extension updates config
4. Next call to LLM uses the selected model (Ollama loads it on demand)

## 7. Memory Budget

### What's NOT using memory:
- The actual LLM models (running in separate Ollama/LM Studio processes)
- Model weights loaded/unloaded by inference server (not extension process)
- HTTP request/response buffers (small, transient)

### What IS using memory:
- Extension process itself (~10-30MB for TypeScript runtime + extensions API)
- Context being assembled in-memory per step (bounded by `contextWindowTokens`)
- Active artifacts loaded during planning (only recent steps, not entire workspace)
- VSCode extension host overhead (already running as part of VS Code)

### Total overhead: ~50MB vs OpenDevin's multi-GB Docker containers.

## 8. File Structure

```
coding-agent-vscode-extension/
├── package.json              # Extension manifest, contributes
├── src/
│   ├── extension.ts          # Entry point (activate/deactivate)
│   ├── orchestrator/
│   │   ├── AgentOrchestrator.ts    # Main plan execution loop
│   │   └── ModelSelector.ts        # Per-step model selection
│   ├── llm-client/
│   │   ├── LLMClientFactory.ts     # Creates Ollama or LM Studio clients
│   │   ├── OllamaClient.ts         # Provider-specific implementation
│   │   └── LMStudioClient.ts       # Provider-specific implementation
│   ├── context-builder/
│   │   ├── ContextBuilder.ts       # Assembles prompts per step
│   │   └── ArtifactLoader.ts       # Loads recent artifacts for context
│   ├── state-manager/
│   │   ├── StateManager.ts         # Persists checkpoints & plans
│   │   ├── PlanValidator.ts        # Validates plan structure
│   │   └── StateStore.ts           # Filesystem KV store (state/<key>.json)
│   ├── tool-registry/
│   │   ├── ToolRegistry.ts         # File I/O + shell commands + browser tools
│   │   ├── FileManager.ts          # Safe file operations
│   │   └── ShellExecutor.ts        # Command execution with validation
│   └── ui/
│       ├── ChatWebView.ts          # Main chat panel UI
│       ├── InlineCompletionProvider.ts  # Tab completion for inline edits
│       └── SidebarView.ts          # Extension sidebar (model selection, status)
├── state/                        # KV store for variables across steps (state/<key>.json)
├── artifacts/                    # Generated per-plan artifacts
├── checkpoints.json              # Current execution checkpoint
├── agent-plan.json               # Active plan being executed
└── README.md                     # Setup + config docs
```

## 9. Error Handling Strategy

- **LLM timeout** → abort step, save partial checkpoint, log error
- **Parse failure** (model output not in expected format) → retry with stricter prompt
- **Artifact write failure** → try alternative path, warn user
- **Plan corruption** → restore from last known-good checkpoint via git history
- **Model load/unload errors** → fall back to default model

## 10. Future Evolution Points (for later iterations)

- [ ] Multi-agent pattern (planner ↔ executor separate roles)
- [ ] Plan regeneration mid-execution if something fails
- [ ] Git-aware operations (commit per step, branch creation)
- [ ] Test execution integration (run pytest/cypress after code gen steps)
- [ ] Context pruning for very long plans (>10 steps)
- [ ] Import/export plan history as JSON
