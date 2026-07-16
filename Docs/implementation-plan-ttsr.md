# Implementation Plan — Stream Abort Rules (TTSR)

## Feature Overview
Rules stay dormant during streaming. When a rule's regex matches accumulated output, the stream aborts and retries with an injected system message containing that rule. Zero overhead when nothing fires.

**Reference:** `Docs/advancedfeatures.md` §1 + `Docs/stream-abort-rules.md`

## Design Decisions (Local-LLM First)
- **Regex-only for v1.** Skip AST/tree-sitter conditions entirely — local models rarely generate complex AST-matchable code structures mid-stream. Regex covers 95% of use cases (no `any`, no direct URLs, no specific patterns). AST support is a future extension.
- **Buffer cap at 8 KB per stream buffer.** Prevents unbounded growth during long generations. Only keep the last N bytes that matter for matching.
- **Injection = append mode only** in v1 (no "discard" mode). Simpler, and works well with local models since they re-read from prompt each turn anyway.
- **No external dependencies.** Pure regex + string ops. No tree-sitter WASM, no AST parsing.

## Architecture
```
TtsrManager (src/stream-abort-rules/TtsrManager.ts)
├── rules: Map<string, Rule>           # registered rules keyed by name
├── buffers: Map<string, BufferState>  # per-stream accumulators
└── injectionRecords: Map<string, number>

Rule = { name, regexPattern (precompiled), scope[], globs?, repeatMode, repeatGap }
BufferState = { text: string, size: number }
```

## Task List

### T1 — Data model + rule registration (core types)
**Source:** `src/stream-abort-rules/TtsrManager.ts`  
**Test:** `tests/stream-abort-rules.test.ts`  
**TODO:** `.todos/ttsr-t1.md`

Create the core data structures: Rule, BufferState, TtsrManager class. Implement `registerRule(name, options)`, `getRules()`. No matching logic yet — just CRUD for rules and basic buffer management.

**Prerequisites:** None. Pure data model work.  
**Context to pass forward:** The TtsrManager constructor takes no external dependencies (pure function library). All state is in-memory. This will be called from the orchestrator's stream loop on each delta chunk.  
**Key constraint:** Each rule must compile its regex once at registration time, not per-delta. Reset `regex.lastIndex = 0` before every `.test()` call (critical for global flags like `/g`).

### T2 — Buffer management + scope matching
**Source:** `src/stream-abort-rules/TtsrManager.ts`  
**Test:** `tests/stream-abort-rules.test.ts`  

Add buffer accumulation per stream key: `checkDelta(delta, source)`. Implement scope matching for `"text"`, `"thinking"` sources. Cap buffers at 8 KB (drop oldest bytes).

**Prerequisites:** T1 (data model exists).  
**Context to pass forward:** Buffer keys are simple strings like "text", "thinking". Scope is a single enum-like string per delta. The `checkDelta` method returns an array of matched rule names (empty = no rules fired). Buffer cap uses `slice(buffer.length - 8000)` approach — just keep the tail end since regex matching works on accumulated text.  
**Key constraint:** Buffer operations must be O(1) amortized per delta chunk to avoid slowing down streaming.

### T3 — Repeat gating + injection records
**Source:** `src/stream-abort-rules/TtsrManager.ts`  
**Test:** `tests/stream-abort-rules.test.ts`  

Implement `markInjected(ruleNames: string[])`, `resetBuffer()`. Track last injected turn index per rule. Support repeat modes: `"once"` and `"every N"`.

**Prerequisites:** T2 (buffer management + basic matching).  
**Context to pass forward:** The orchestrator calls `resetBuffer()` at the start of each new turn (between steps in plan execution). Current message count is passed as a number parameter. Rules with repeat mode "once" are effectively disabled after first injection for that session.  
**Key constraint:** Injection records must survive buffer reset — they track turns, not buffers.

### T4 — Globs and file path gating
**Source:** `src/stream-abort-rules/TtsrManager.ts`  
**Test:** `tests/stream-abort-rules.test.ts`  

Add optional glob matching on rule scope. Use a simple glob library or implement basic `*`/`**` support (no need for full POSIX globs — local LLM use cases are simple: `*.ts`, `src/**/*.py`). Implement `checkDelta(delta, source, filePaths?)`.

**Prerequisites:** T3 (repeat gating).  
**Context to pass forward:** File paths come from the orchestrator as an array of strings representing touched files in a delta. Globs like `src/**/*.ts` filter which rules fire based on what's being edited/created. This is optional per-rule — if globs is empty, path gating is skipped entirely.  
**Key constraint:** Keep glob matching fast (O(rules × paths) worst case). Pre-compile globs into a simple pattern matcher during rule registration.

### T5 — Injection + abort protocol integration
**Source:** `src/stream-abort-rules/TtsrManager.ts` + orchestrator wiring  
**Test:** `tests/stream-abort-rules.test.ts`  

Add `buildInjectionText(ruleNames: string[]): string`. Wire into the orchestrator's `callLLM`: on rule match, abort current stream via AbortController and retry with injected message appended to history.

**Prerequisites:** T4 (all matching + gating).  
**Context to pass forward:** The integration point is `AgentOrchestrator.callLLM(context, model)`. Currently it streams chunks into a string buffer. After this task: when `ttsrManager.checkDelta(chunk, source)` returns non-empty array, call `controller.abort()`, build injection text via TTSR manager, reconstruct context with injected message at end of history, and retry the LLM call from scratch (not streaming continuation — local models need full prompt).  
**Key constraint:** Abort must be clean. Set a flag on the orchestrator so the stream loop knows to expect a retry rather than treating it as an error.

### T6 — Buffer overflow protection + memory safety
**Source:** `src/stream-abort-rules/TtsrManager.ts`  
**Test:** `tests/stream-abort-rules.test.ts`  

Add global buffer size cap (128 KB total across all buffers). Implement ring-buffer style eviction: oldest buffer entries get pruned first when budget exceeded. Add per-rule memory limits.

**Prerequisites:** T5 (full matching pipeline working end-to-end).  
**Context to pass forward:** During very long generations, buffers can grow large. The cap prevents OOM on resource-constrained local LLM setups. Eviction strategy: maintain a global counter of total bytes across all buffers; when it exceeds budget, find the buffer whose last delta was added earliest and truncate its tail.  
**Key constraint:** After truncation, previously matched rules may re-fire (false positives). Document this in comments — acceptable tradeoff for memory safety.

### T7 — End-to-end integration tests
**Source:** `tests/stream-abort-rules.test.ts`  
**Test:** Integration test suite  

Write comprehensive integration tests covering: rule registration → delta stream → match detection → injection text generation → abort/retry flow. Test edge cases: empty buffers, overlapping rules, same-rule-firing-twice (should be gated).

**Prerequisites:** All previous TTSR tasks.  
**Context to pass forward:** Tests should use a mock LLM client similar to existing orchestrator tests (`_mockLLMClient` injection pattern). Each test verifies a complete lifecycle: register rule → feed chunks → verify match → verify injected text contains rule name. Use the existing `run()` runner from `tests/test-runner.ts`.  
**Key constraint:** No external HTTP calls in tests — everything mocked or in-memory.

## Estimated Tasks per Sub-session
- Session 1: T1 + T2 (data model + basic matching)
- Session 2: T3 + T4 (gating + path filtering)
- Session 3: T5 + T6 (integration + safety)
- Session 4: T7 (comprehensive tests)

## Testing Strategy
- Unit test each `checkDelta` call against known inputs/outputs
- Test buffer overflow behavior explicitly  
- Test injection text format matches what the orchestrator expects
- Integration: simulate a full LLM stream with rules and verify abort happens at right moment
