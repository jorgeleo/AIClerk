# Implementation Plan — Subagents (Task Tool)

## Feature Overview
Spawn dedicated subagent sessions that run independently with their own model instance and tool registry. Subagents produce structured output via a `yield` protocol and can communicate via an in-process IRC-style message bus.

**Reference:** `Docs/advancedfeatures.md` §3 + `Docs/subagents.md`

## Design Decisions (Local-LLM First)
- **In-process execution only for v1.** Skip subprocess/worktree isolation entirely — complex, platform-specific, and adds significant overhead. In-process subagents share memory but have isolated tool registries and model instances. Work in a future extension with `apfs-clone` / `git-clone`.
- **No IRC bus for v1.** Simple yield-based communication is sufficient. IRC channels can be added as an optional enhancement later when we know the real use cases.
- **Read-only agent safety via tool allowlist.** No need for separate sandbox mechanisms — if all declared tools are from a safe set, the subagent cannot modify files.
- **Soft request budgets** (default 200) to prevent runaway local LLM consumption. Local models can be slow/expensive — guardrails matter more than with cloud APIs.

## Architecture
```
TaskExecutor (src/subagents/TaskExecutor.ts)
├── spawn(agentName, assignment, options): Promise<SubagentResult>
└── createSession(parentContext, agentDef, assignment): AgentSession

AgentDefinition (parsing from .md files)
├── name: string
├── description: string
├── systemPrompt: string
├── tools: string[]
├── blocking: boolean
└── model?: string  # optional override

SubagentResult = { output: YieldItem[], exitReason, usage }
YieldItem = { type: string, data: unknown }
```

## Task List

### T1 — Agent definition parser + basic types
**Source:** `src/subagents/AgentDefinition.ts`  
**Test:** `tests/subagents.test.ts`  
**TODO:** `.todos/subagent-t1.md`

Create YAML frontmatter parser for agent markdown files. Define AgentDefinition, SubagentResult, YieldItem interfaces. Parse from format: `---\nname:\n...\n---\nsystem prompt...`.

**Prerequisites:** None. Pure parsing work.  
**Context to pass forward:** Frontmatter is between triple-dashes at the top of .md files. Fields: name (required), description, tools (array), blocking (boolean, default true), model (string, optional). System prompt is everything after frontmatter. Parser should handle missing fields gracefully — only `name` and system prompt are truly required for minimal agents.  
**Key constraint:** YAML parsing must be lightweight — use a simple regex-based parser rather than pulling in js-yaml or similar large deps.

### T2 — Agent discovery (search paths)
**Source:** `src/subagents/AgentDiscovery.ts`  
**Test:** `tests/subagents.test.ts`  

Implement search for agent definitions: bundled agents, ~/.config/aiclerk/agents/*.md, project-level `.aiclerk/agents/*.md`. Load and parse found files.

**Prerequisites:** T1 (agent definition types + parser).  
**Context to pass forward:** Discovery returns a map of name → AgentDefinition. Search order: bundled first (shipped with extension), then user-level (~/.config/aiclerk/agents/), then project-level (.aiclerk/agents/). If multiple agents have the same name, later ones override earlier ones.  
**Key constraint:** Fallback to empty map if agent directories don't exist — don't throw errors for missing directories.

### T3 — AgentSession + yield protocol
**Source:** `src/subagents/AgentSession.ts`  
**Test:** `tests/subagents.test.ts`  

Implement the Session class: manages model instance, tool registry (minus task tool to prevent recursion), and yield collection. Subagent runs until it yields or hits budget limit.

**Prerequisites:** T2 (discovery returns agent definitions).  
**Context to pass forward:** AgentSession receives an AgentDefinition and assignment text. It constructs its own prompt from `[agent.system-prompt] + [assignment]`. Tool registry is built from `agentDef.tools` — the "task" tool is always removed to prevent infinite recursion. Session tracks yielded items in an array. When subagent calls yield(), items are collected and session completes.  
**Key constraint:** The yield tool must be accessible to all agents (it's how they signal completion). Never remove it from the tool registry, even for read-only agents.

### T4 — TaskExecutor spawn + budget enforcement
**Source:** `src/subagents/TaskExecutor.ts`  
**Test:** `tests/subagents.test.ts`  

Implement `spawn(agentName, assignment, options)`. Create AgentSession, run it until completion or budget exceeded. Enforce soft/hard request budgets via system message injection and forced termination.

**Prerequisites:** T3 (AgentSession exists).  
**Context to pass forward:** Spawn takes agent name + assignment text + optional schema validation. Creates a session with its own model instance (from config, defaulting to "smol" role for cost efficiency). Budget enforcement: after 200 requests (default), inject warning message into next turn. At 300 requests (1.5x), force final yield before termination. Track request count per session.  
**Key constraint:** Spawn must be synchronous in creation but asynchronous in execution — return a Promise immediately, run the agent in background. If spawn fails (agent not found), throw descriptive error.

### T5 — Schema validation for yields
**Source:** `src/subagents/SchemaValidator.ts` + TaskExecutor integration  
**Test:** `tests/subagents.test.ts`  

Implement basic schema validation against JSON Schema subset. Validate yield data against user-provided outputSchema before returning to parent. Retry on failure up to 3 times with error feedback.

**Prerequisites:** T4 (executor running agents).  
**Context to pass forward:** Schema is a simple object with `properties`, `required`, and type fields. Validation checks: all required properties present, types match at top level only (no deep validation — keep it simple for local LLMs). On failure, inject error message into next subagent turn asking them to fix the output format.  
**Key constraint:** Schema validator must be fast (<1ms per check). No external schema libraries — implement basic validation inline.

### T6 — Read-only agent safety
**Source:** `src/subagents/TaskExecutor.ts` + AgentSession  
**Test:** `tests/subagents.test.ts`  

Implement `isReadOnlyAgent(agentDef)` check using tool allowlist. Prevent write-capable tools from being added to read-only agents. Document the safety invariant in code comments.

**Prerequisites:** T5 (schema validation).  
**Context to pass forward:** READ_ONLY_TOOL_NAMES = ["read", "grep", "glob", "yield", "task"]. When an agent declares only these tools, it's considered safe — no file modifications possible. The executor validates this at spawn time and logs a warning if the agent claims read-only but has write-capable tools.  
**Key constraint:** This is a safety guarantee, not enforcement — it relies on correct tool naming. If someone adds a "write" tool to a supposedly read-only agent definition, the check will catch it but won't prevent execution (that would require deeper sandboxing).

### T7 — Integration with orchestrator
**Source:** `src/orchestrator/AgentOrchestrator.ts` + TaskExecutor  
**Test:** `tests/subagents.test.ts`  

Wire subagent spawning into the orchestrator's tool invocation system. The "task" tool becomes a special case in ToolRegistry that delegates to TaskExecutor instead of direct execution.

**Prerequisites:** T6 (all subagent components working).  
**Context to pass forward:** When the LLM calls the "task" tool with assignment text and agent name, the orchestrator routes it through TaskExecutor.spawn(). The result is fed back to the parent model as structured output from yield items. Parent continues execution after subagent completes (blocking=true behavior).  
**Key constraint:** The "task" tool must appear in the base tool registry available to all agents. Its presence doesn't mean the agent can spawn infinite recursion — that's prevented by AgentSession removing it from its own tool set.

### T8 — End-to-end integration tests
**Source:** `tests/subagents.test.ts`  
**Test:** Integration test suite  

Write comprehensive tests covering: agent discovery, successful yield protocol, budget enforcement (soft + hard), schema validation pass/fail, read-only safety checks, error handling for missing agents.

**Prerequisites:** All previous subagent tasks.  
**Context to pass forward:** Tests should mock the LLM client (similar to orchestrator test pattern). Key scenarios: 1) agent spawns, yields findings → parent receives structured output; 2) agent exceeds budget → warning injected, forced yield at hard limit; 3) schema validation fails → retry with feedback, eventually succeeds or times out.  
**Key constraint:** No external HTTP calls — mock all LLM interactions. Budget enforcement tested by setting low budgets (e.g., max 5 requests).

## Estimated Tasks per Sub-session
- Session 1: T1 + T2 (agent definitions + discovery)
- Session 2: T3 + T4 (sessions + executor + budgets)
- Session 3: T5 + T6 (validation + safety)
- Session 4: T7 + T8 (integration + tests)

## Testing Strategy
- Agent discovery: verify files found at all three search locations
- Yield protocol: agent yields → parent receives structured data, not prose
- Budget enforcement: inject enough turns to trigger soft warning and hard limit
- Schema validation: test both passing schema match and failing with retry feedback
- Read-only safety: verify agents with write tools are flagged, pure read tools pass
