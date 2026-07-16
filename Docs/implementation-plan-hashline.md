# Implementation Plan — Hashline Edits

## Feature Overview
Prepend a content-derived hash to every file read output. The edit command validates current file matches the stated hash before applying changes. If stale, recover via historical snapshot matching and anchor remapping.

**Reference:** `Docs/advancedfeatures.md` §2 + `Docs/hashline-edits.md`

## Design Decisions (Local-LLM First)
- **xxHash32 truncated to 16 bits.** Simple, fast, ~1 in 65K collision probability per file pair. More than sufficient for edit validation — collisions are caught at patch application time anyway. No crypto needed.
- **No external dependencies for v1.** Implement xxHash32 manually or use a simple hash function. Local LLM setups often have minimal deps.
- **Ring buffer: 4 versions per path, 30 paths max, 64 KB total memory.** Conservative budget — most coding sessions touch far fewer files.
- **Simple prefix stripping regex** rather than full markdown parser. Models echo their own read output into edit commands; we need to clean it before parsing.

## Architecture
```
HashlineEngine (src/hashline/HashlineEngine.ts)
├── computeFileHash(text): string          # 4 hex chars
├── SnapshotStore                          # ring buffer of file snapshots
└── PatchParser                            # parse hashline edit syntax

SnapshotStore
├── record(path, text): void              # add snapshot to ring buffer
├── byHash(path, hash): FileSnapshot?     # lookup historical version
└── evictIfNecessary(): void             # LRU eviction

PatchParser
├── parse(content): EditOperation[]       # SWAP, DEL, INS BEFORE/POST/HEAD/TAIL
├── stripPrefixes(content): string        # remove N: prefixes and [path#hash] headers
└── mapEditsOntoLive(oldText, newText, edits): EditOperation[]  # recovery path
```

## Task List

### T1 — Hash computation + snapshot store (core)
**Source:** `src/hashline/HashlineEngine.ts`  
**Test:** `tests/hashline-edits.test.ts`  
**TODO:** `.todos/hashline-t1.md`

Implement `computeFileHash(text)` using xxHash32 seed 0, AND 0xFFFF. Implement `SnapshotStore.record(path, text)`, `byHash(path, hash)`. Store snapshots in a per-path array; evict oldest when >4 versions per path. Total memory tracked across all paths.

**Prerequisites:** None. Pure algorithm work.  
**Context to pass forward:** Hash is 4 uppercase hex chars (e.g., "AB3E"). Normalization strips trailing whitespace from every line: `text.replace(/[ \t\r]+(?=\n|$)/g, "")`. The SnapshotStore uses a simple array per path with push/shift; LRU eviction is based on last-access timestamp.  
**Key constraint:** Hash must be deterministic — identical content always produces the same hash. Test this explicitly.

### T2 — Read output formatting
**Source:** `src/hashline/HashlineEngine.ts`  
**Test:** `tests/hashline-edits.test.ts`  

Implement `formatReadOutput(filePath, text): string`. Output format: `[path#hash]` header followed by `N:` prefixed lines.

**Prerequisites:** T1 (hash + snapshot store).  
**Context to pass forward:** The read tool in ToolRegistry will call this function when hashline mode is enabled (config flag). Path display uses basename when file is under workspace root, otherwise a shortened full path. Line numbers start at 1 and are sequential.  
**Key constraint:** Output must be deterministic — same content always produces identical formatted output.

### T3 — Edit syntax parser
**Source:** `src/hashline/HashlineEngine.ts`  
**Test:** `tests/hashline-edits.test.ts`  

Parse hashline edit commands: SWAP, DEL, INS BEFORE, INS POST, INS HEAD, INS TAIL. Return an array of typed edit operations.

**Prerequisites:** T2 (read formatting).  
**Context to pass forward:** The parser receives raw model output that may contain a mix of hashline syntax and free text. It identifies `[path#hash]` sections and parses the commands within each section. Each command is on its own line, followed by replacement content until the next command or end-of-section. Parser state machine: HEADER → COMMAND → CONTENT → (next header OR end).  
**Key constraint:** Parser must be tolerant of model output quirks — skip lines it doesn't understand rather than failing entirely.

### T4 — Prefix stripping
**Source:** `src/hashline/HashlineEngine.ts`  
**Test:** `tests/hashline-edits.test.ts`  

Implement `stripWriteContent(content): string`. Remove `[path#hash]` headers and strip `N:` line prefixes from model's echo'd read output.

**Prerequisites:** T3 (parser exists).  
**Context to pass forward:** Before parsing, call this on the raw edit content. Regex: `/^\s*(?:>>>|>>)?\s*([+*-]\s*)?(\d+):(.*)$/` matches lines with optional markdown prefixes (`>>>`, `>>`) followed by line number and colon. Also strips `[path#hash]` section headers via `/\[[^\]]+#[A-F0-9]{4}\]/`.  
**Key constraint:** Must not strip legitimate content — only lines matching the known prefix patterns.

### T5 — Patch application (fresh file path)
**Source:** `src/hashline/HashlineEngine.ts`  
**Test:** `tests/hashline-edits.test.ts`  

Implement `applyEdits(content: string, edits: EditOperation[]): string`. Apply SWAP, DEL, INS operations to produce new content.

**Prerequisites:** T4 (prefix stripping + parser).  
**Context to pass forward:** Operations are applied in the order they appear in the edit list. For SWAP start=end: replace lines [start..end] with replacement content. For DEL line(s): remove specified lines. For INS operations: insert at position. Line numbers are 1-based and refer to positions in the current (pre-edit) content.  
**Key constraint:** All edits must be applied consistently — if one edit changes line numbers, subsequent edits still use original indices (apply all reads first, then apply writes).

### T6 — Recovery path: stale anchor remapping
**Source:** `src/hashline/HashlineEngine.ts`  
**Test:** `tests/hashline-edits.test.ts`  

Implement `mapEditsOntoLive(oldText, newText, edits)`. When a file's hash doesn't match the current content but matches an older snapshot, remap edit targets to their new positions.

**Prerequisites:** T5 (patch application).  
**Context to pass forward:** The recovery path is triggered when `computeFileHash(currentContent) !== section.fileHash` AND `SnapshotStore.byHash(path, fileHash)` finds a historical match. For each SWAP/DEL edit targeting line N in old snapshot: search live content for the same text (exact match on that line). If found at index M, use M instead of N. For INS operations based on anchors: find anchor line content in live file and insert relative to its new position.  
**Key constraint:** Fallback strategy when exact match fails — use closest anchor or signal error. Document the failure case clearly for the model's error message.

### T7 — Integration with ToolRegistry
**Source:** `src/tool-registry/ToolRegistry.ts` + HashlineEngine integration  
**Test:** `tests/hashline-edits.test.ts`  

Wire hashline mode into the read and edit tools in ToolRegistry. Add config flag to enable/disable. Implement error message generation for stale hashes (tells model to re-read).

**Prerequisites:** T6 (full engine working end-to-end).  
**Context to pass forward:** The ToolRegistry already has `readFile` and `writeFile` methods. When hashline mode is enabled, the read tool wraps its output through `formatReadOutput`. The edit command validates hashes before applying edits. If hash mismatch + no snapshot recovery → return error message: "Edit failed for {path}: content hash mismatch\nExpected: {expected}  Got: {actual}\nPlease re-read the file using \`read\` before editing."  
**Key constraint:** Hashline mode must be opt-in (config flag). When disabled, behave exactly as before — no performance impact on existing workflows.

### T8 — End-to-end integration tests
**Source:** `tests/hashline-edits.test.ts`  
**Test:** Integration test suite  

Write comprehensive tests covering: hash computation determinism, snapshot eviction, full read → edit cycle (success + failure), recovery path with line shifts, prefix stripping edge cases.

**Prerequisites:** All previous Hashline tasks.  
**Context to pass forward:** Tests should verify the complete lifecycle from file content through hash computation, formatting, parsing, and application. Include tests for: identical content = same hash, single-char change = different hash, snapshot eviction (push beyond 4 versions), recovery when lines have shifted. Use existing `run()` runner pattern.  
**Key constraint:** No external HTTP calls or file system operations — mock everything in-memory where possible.

## Estimated Tasks per Sub-session
- Session 1: T1 + T2 (hash + snapshot + read formatting)
- Session 2: T3 + T4 (parser + prefix stripping)
- Session 3: T5 + T6 (patch application + recovery)
- Session 4: T7 + T8 (integration + tests)

## Testing Strategy
- Hash determinism: same input → same hash (test multiple times)
- Collision resistance: different inputs should almost never produce same hash
- Snapshot eviction boundary: verify oldest removed when >4 versions
- Recovery path: simulate file changing between read and edit, verify remapping works
- Error message clarity: stale hash error must explicitly tell model to re-read
