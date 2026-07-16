# Implementation Plan — Hindsight Memory (Local)

## Feature Overview
A local memory system that stores durable facts (retained mid-session), searches them via text recall, and synthesizes answers over accumulated memories. **Key innovation: mental models** — automatically generated summaries of the memory bank injected into every prompt on startup as background knowledge without per-turn search cost.

**Reference:** `Docs/advancedfeatures.md` §4 + `Docs/hindsight-memory.md`

## Design Decisions (Local-LLM First)
- **No vector embeddings for v1.** Skip semantic similarity entirely — local LLMs don't have embedding models readily available, and maintaining them adds complexity. Use exact text matching with simple TF-IDF scoring instead. Recall searches by keyword overlap only.
- **Pure HTTP client to external Hindsight server.** The memory backend is a thin wrapper around an HTTP API (not embedded). This keeps the extension lightweight — no SQLite, no embeddings, no vector search needed locally. If no Hindsight server is configured, memory features gracefully fall back to no-op.
- **Mental models use local LLM for summarization.** Since we don't have semantic embedding infrastructure, mental model generation uses a call to the local model (same as the agent). The seed query tells the model what to summarize; the result is stored locally in a JSON file.
- **File-based storage** for simplicity. Memories and mental models persist as JSON files on disk (under workspace directory or `~/.config/aiclerk/`). No database dependencies.

## Architecture
```
HindsightClient (src/hindsight/HindsightClient.ts)
├── baseUrl: string
├── apiKey?: string
├── retain(bankId, content, options): Promise<void>
├── recall(bankId, query, options): Promise<RecallResult[]>
└── reflect(bankId, query, options): Promise<string>

MentalModelStore (src/hindsight/MentalModelStore.ts)
├── seeds: MentalSeed[]       # loaded from config JSON
├── create(seedName, content): void   # idempotent write to disk
└── loadAll(): MentalModel[]          # read all models from disk

MentalModelInjector (src/hindsight/MentalModelInjector.ts)
├── injectIntoPrompt(models: MentalModel[], budget: number): string
└── bootstrap(session): Promise<void>   # 1.5s deadline fallback
```

## Task List

### T1 — HTTP client for Hindsight API
**Source:** `src/hindsight/HindsightClient.ts`  
**Test:** `tests/hindsight.test.ts`  
**TODO:** `.todos/hindsight-t1.md`

Implement the thin HTTP wrapper. Methods: `retain(bankId, content, options?)`, `recall(bankId, query, options?)`, `reflect(bankId, query, options?)`. Uses native `fetch()` — no SDK dependency. Handle 404 gracefully (no server = disabled memory).

**Prerequisites:** None. Pure HTTP client work.  
**Context to pass forward:** The Hindsight API is assumed to exist at a configurable base URL with endpoints: `/v1/{bankId}/memories` (POST for retain), `/v1/{bankId}/recall` (POST for recall), `/v1/{bankId}/reflect` (POST for reflect). All responses are JSON. If the server returns 404 or is unreachable, operations return empty results (graceful degradation — memory disabled vs broken).  
**Key constraint:** No external HTTP libraries — use native `fetch()` available in Node.js 18+ and modern VS Code runtime. Timeouts: 30s per request, 5s for bootstrap deadline.

### T2 — Local memory store (file-based)
**Source:** `src/hindsight/MemoryStore.ts`  
**Test:** `tests/hindsight.test.ts`  

Implement in-memory + file-backed storage for memories and mental models when no Hindsight server is configured. Store as JSON files under workspace directory or `~/.config/aiclerk/hindsight/`. Support tags, document grouping, timestamps.

**Prerequisites:** T1 (HTTP client — now we can test both paths).  
**Context to pass forward:** Memory items have: content (string), tags (array of strings like ["project:/my-app", "architecture"]), timestamp (ISO string), context (optional metadata), documentId (grouping key). Mental models are named summaries with a refresh timestamp. File format is simple JSON — no database, no WAL files.  
**Key constraint:** File operations must be safe: write to temp file first, then rename atomically. Handle concurrent access gracefully (simple file locks via fs-extra or basic stat checks).

### T3 — Mental model generation
**Source:** `src/hindsight/MentalModelStore.ts`  
**Test:** `tests/hindsight.test.ts`  

Implement mental model creation from seed configuration. The seed's source query is sent to the local LLM as a reflect-like call; result is stored as a named mental model on disk.

**Prerequisites:** T2 (local store exists).  
**Context to pass forward:** Seeds are defined in `~/.config/aiclerk/mental-models.json` or project-level `.aiclerk/mental-models.json`. Each seed has: id (unique), name (human-readable), source_query (what to summarize), scopes. When a model with the same ID already exists on disk, it's NOT overwritten — seeds are create-only. Manual refresh requires explicit delete + reseed operation.  
**Key constraint:** Model generation uses a local LLM call (same infrastructure as orchestrator). Set appropriate timeout and handle failures gracefully (missing model = skip that seed).

### T4 — Mental model injection into prompts
**Source:** `src/hindsight/MentalModelInjector.ts`  
**Test:** `tests/hindsight.test.ts`  

Implement prompt injection: load all mental models, sort by name, enforce 16 KB budget, wrap in `<mental_models>` XML tags with preamble. Preamble tells LLM to treat as background knowledge, not instructions.

**Prerequisites:** T3 (models can be created and stored).  
**Context to pass forward:** The injector is called during context building, before the agent prompt is assembled. It loads all models from disk, sorts by name alphabetically for deterministic ordering, then renders them with budget enforcement: each model gets a heading (`# {name}`) + truncated content. If total would exceed 16KB, stop adding more models.  
**Key constraint:** Budget enforcement must be strict — don't exceed the configured limit even if one model is very long. Preamble text should warn about potential staleness and prefer current conversation context over memory.

### T5 — Bootstrap with deadline fallback
**Source:** `src/hindsight/MentalModelInjector.ts`  
**Test:** `tests/hindsight.test.ts`  

Implement bootstrap logic: on first turn of session, race mental model loading against 1.5s deadline. If models aren't ready by then, continue without them and refresh in background (Promise.race pattern).

**Prerequisites:** T4 (injection working with loaded models).  
**Context to pass forward:** Bootstrap is called once at session start, before any agent prompts are built. It loads existing mental models from disk (fast operation if files exist) or fetches from Hindsight server (slow operation). If the server hasn't generated models yet, 1.5s deadline prevents blocking the user experience. Background refresh will populate models for subsequent turns.  
**Key constraint:** The bootstrap function must never throw — any error results in no mental models injected, which is acceptable behavior (graceful degradation).

### T6 — Bank scoping + tag filtering
**Source:** `src/hindsight/MemoryStore.ts` + HindsightClient integration  
**Test:** `tests/hindsight.test.ts`  

Implement bank scope policies: "global" (shared across projects), "per-project-tagged" (scoped to working directory path). Tag-based filtering in recall operations.

**Prerequisites:** T5 (bootstrap working end-to-end).  
**Context to pass forward:** Bank IDs are strings like "default", "user-preferences". Each bank has a scope policy that determines which memories it contains and how they're tagged. Recall operations accept optional tags filter — only return memories matching all specified tags. Document the scoping behavior clearly for users setting up memory banks.  
**Key constraint:** Tag filtering is exact match, not fuzzy search. If user requests tag "typescript", it returns only memories with exactly that tag (not related tags like "ts" or "typescript-eslint").

### T7 — Integration with context builder
**Source:** `src/context-builder/ContextBuilder.ts` + HindsightInjector  
**Test:** `tests/hindsight.test.ts`  

Wire mental models into the context building pipeline. On each turn, check if mental models need refresh (based on seed configuration). Inject loaded models into the prompt at index -1 (before user message).

**Prerequisites:** T6 (bank scoping + tag filtering working).  
**Context to pass forward:** The ContextBuilder already builds prompts from plan state and recent artifacts. After this integration, it also calls MentalModelInjector.loadMentalModelsBlock() for each bank configured in the seed file. Results are injected into the message array before user messages. Refresh triggers: after consolidation (if configured), on explicit refresh command.  
**Key constraint:** Context builder must handle missing mental models gracefully — if no models exist, just build the prompt without them. No errors or warnings to the LLM.

### T8 — End-to-end integration tests
**Source:** `tests/hindsight.test.ts`  
**Test:** Integration test suite  

Write comprehensive tests covering: HTTP client (mocked), local store CRUD operations, mental model creation + injection, bootstrap deadline behavior, tag filtering in recall, bank scoping isolation.

**Prerequisites:** All previous hindsight tasks.  
**Context to pass forward:** Tests should mock the Hindsight server (or use a simple in-memory implementation). Key scenarios: 1) retain → recall returns same content; 2) mental model generation via seed; 3) injection into prompt respects budget limit; 4) bootstrap deadline fires and continues without models.  
**Key constraint:** No external HTTP calls — mock all network operations. Use in-memory store for local mode tests.

## Estimated Tasks per Sub-session
- Session 1: T1 + T2 (HTTP client + local storage)
- Session 2: T3 (mental model generation)
- Session 3: T4 + T5 (injection + bootstrap deadline)
- Session 4: T6 + T7 (scoping + context builder integration)
- Session 5: T8 (comprehensive tests)

## Testing Strategy
- HTTP client: mock fetch responses for success, 404, and error cases
- Local store: verify file read/write round-trip with tags and timestamps
- Mental models: seed → generation → storage → injection (full pipeline)
- Bootstrap deadline: test both fast-load path (<1.5s) and slow path (>1.5s timeout)
- Scoping isolation: memories in "global" bank accessible everywhere, "per-project" restricted
