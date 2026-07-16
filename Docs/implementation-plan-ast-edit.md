# Implementation Plan — AST Edit (Structural Code Rewrites)

## Feature Overview
Use tree-sitter to find and replace code by structure rather than text. Patterns use metavariables (`$VAR`, `$$$ARGS`) for capturing sub-trees, enabling rewrite rules like renaming functions or deleting all console.log calls across a codebase.

**Reference:** `Docs/advancedfeatures.md` §5 + `Docs/ast-edit.md`

## Design Decisions (Local-LLM First)
- **Use tree-sitter-wasm via npm package.** The `tree-sitter` npm package provides WASM bundles for 40+ languages. This is the standard approach in Node.js ecosystems and doesn't require native compilation.
- **Dry-run by default.** AST edits are destructive — always show preview first, never modify files without explicit approval. This is critical when a local LLM might generate aggressive rewrites.
- **AST-Grep compatible patterns only.** Don't build our own query language — use the same pattern syntax as ast-grep (already used in TTSR AST conditions). Patterns like `$A && $A()` → `$A?.()` are already understood by both tools.
- **Bottom-up substitution** to avoid offset shifts. When replacing matches from end-of-file first, earlier replacements don't invalidate later positions.

## Architecture
```
AstEditEngine (src/ast-edit/AstEditEngine.ts)
├── astEdit(rewrites[], paths, options): Promise<AstEditResult>
└── parsePatterns(patterns[]): Pattern[]     # compile AST-Grep patterns

Pattern = { source: string, compiledQuery, language }
AstEditResult = { changes, totalReplacements, filesTouched, applied, parseErrors[] }

FileDiscoverer (src/ast-edit/FileDiscoverer.ts)
├── discoverFiles(basePath, glob): string[]  # respect gitignore, maxFiles limit
└── filterByExtension(paths, exts?): string[] # optional type filtering
```

## Task List

### T1 — File discovery + language detection (foundation)
**Source:** `src/ast-edit/FileDiscoverer.ts`  
**Test:** `tests/ast-edit.test.ts`  
**TODO:** `.todos/astedit-t1.md`

Implement file discovery respecting gitignore, with max files limit. Map file extensions to tree-sitter languages (ts → typescript, py → python, rs → rust, etc.).

**Prerequisites:** None. Pure file system + mapping work.  
**Context to pass forward:** The discoverer takes a base path and optional glob pattern. It uses `globby` or the built-in Node.js glob for basic patterns (`*.ts`, `src/**/*.py`). Language map: `.ts/.tsx → typescript`, `.js/.jsx → javascript`, `.rs → rust`, `.go → go`, `.py → python`. Max files limit is 1000 by default (configurable).  
**Key constraint:** File discovery must be fast — use glob with maxFiles and early termination when limit reached. Don't try to parse every file if we've already found enough matches.

### T2 — Pattern compilation + tree-sitter integration
**Source:** `src/ast-edit/AstEditEngine.ts`  
**Test:** `tests/ast-edit.test.ts`  

Implement pattern compilation: take AST-Grep patterns and convert to tree-sitter queries. Use the `tree-sitter-wasm` npm package for parsing. Handle metavariables ($X, $$$ARGS).

**Prerequisites:** T1 (language detection working).  
**Context to pass forward:** Patterns like `$A && $A()` are converted into tree-sitter match patterns that capture sub-trees. The `$$$ARGS` variadic captures zero or more children of a function call node. Pattern compilation happens once per pattern (not per file) and caches the compiled query object.  
**Key constraint:** If tree-sitter parsing fails for any reason, catch it and continue processing other files — don't let one parse error stop the entire operation.

### T3 — Match finding across AST
**Source:** `src/ast-edit/AstEditEngine.ts`  
**Test:** `tests/ast-edit.test.ts`  

Implement match finding: given a compiled pattern, find all occurrences in an AST. Return position (byte offset) and captured metavariables for each match.

**Prerequisites:** T2 (patterns compile to tree-sitter queries).  
**Context to pass forward:** For each file, parse its content into an AST using the language-specific parser. Walk the AST looking for matches against compiled patterns. Each match records: start offset, end offset, captured metavariables ($X → text of subtree), and the matched node's type.  
**Key constraint:** Match finding must be efficient — use tree-sitter's built-in query matching (not manual walking). For large files (>10KB), consider skipping or limiting matches to avoid performance issues on resource-constrained local LLM setups.

### T4 — Substitution engine
**Source:** `src/ast-edit/AstEditEngine.ts`  
**Test:** `tests/ast-edit.test.ts`  

Implement substitution: replace matched text with output template, substituting captured metavariables. Sort matches bottom-up (end-first) to avoid offset shifts when applying multiple replacements in the same file.

**Prerequisites:** T3 (matches found with captures).  
**Context to pass forward:** When multiple patterns match the same AST node or overlapping positions, apply substitutions from end-of-file toward start. This ensures byte offsets don't shift as earlier replacements are applied. For each match: extract captured metavariable values ($X → matched subtree text), substitute into output template (`oldName($$$ARGS)` → `newName($$$ARGS)` where $$$ARGS is the captured arguments).  
**Key constraint:** If a pattern produces no captures (e.g., `$X` matches but $X not used in template), just use the match text directly. Handle empty replacements gracefully (pattern deletes matched code).

### T5 — Dry-run mode + preview output
**Source:** `src/ast-edit/AstEditEngine.ts`  
**Test:** `tests/ast-edit.test.ts`  

Implement dry run: find all matches across files, produce structured preview without modifying anything. Format changes for display (path, before snippet truncated to 10 lines, after snippet).

**Prerequisites:** T4 (substitution working correctly).  
**Context to pass forward:** Dry-run is the default mode. The result includes: `changes` array with path/before/after snippets, `totalReplacements`, `filesTouched`, `filesSearched`. Snippets are truncated at 10 lines max to avoid bloating output. Parse errors collected separately (per-file).  
**Key constraint:** Dry-run must never write to disk — verify this explicitly in tests. If dry-run fails or throws, no files should be modified.

### T6 — Apply mode + error handling
**Source:** `src/ast-edit/AstEditEngine.ts`  
**Test:** `tests/ast-edit.test.ts`  

Implement apply mode: write changes back atomically (one file at a time). Collect parse errors per-file rather than failing the entire operation. Support optional `failOnParseError` flag.

**Prerequisites:** T5 (dry-run working end-to-end).  
**Context to pass forward:** When user accepts dry-run results and calls with `apply: true`, write each file's new content atomically using temp file + rename pattern. Parse errors are collected and returned in the result but don't abort other files. If failOnParseError is set, any single parse error throws immediately (all-or-nothing semantics).  
**Key constraint:** Each file write must be atomic — if writing fails mid-operation, that file should remain unchanged. Use try/catch per-file so one failed write doesn't undo successful writes in the same batch.

### T7 — Integration with ToolRegistry
**Source:** `src/tool-registry/ToolRegistry.ts` + AstEditEngine  
**Test:** `tests/ast-edit.test.ts`  

Wire AST edit into the tool registry as a new "ast_edit" tool. Accepts ops array (pattern → replacement), paths/glob, dryRun flag. Return structured result for model consumption.

**Prerequisites:** T6 (AST engine fully working).  
**Context to pass forward:** The ast_edit tool appears in ToolRegistry alongside read/write/edit tools. When the LLM calls it with ops like `[{pat: "oldName($$$ARGS)", out: "newName($$$ARGS)"}]` and paths, the engine processes them. Result is formatted as a readable summary (not raw JSON — local models parse structured text better than nested objects).  
**Key constraint:** The tool description in the registry must clearly communicate that dry-run is default behavior and writes require explicit apply=true parameter.

### T8 — End-to-end integration tests
**Source:** `tests/ast-edit.test.ts`  
**Test:** Integration test suite  

Write comprehensive tests covering: file discovery with globs, pattern matching across languages (TS, JS, Rust), metavariable capture and substitution, dry-run vs apply modes, parse error handling, bottom-up sorting correctness.

**Prerequisites:** All previous AST edit tasks.  
**Context to pass forward:** Tests should create temporary files in memory or temp directories containing sample code snippets. Key scenarios: 1) simple rename across files (function name change); 2) delete console.log calls; 3) optional chaining conversion ($A && $A() → $A?.()); 4) parse error on malformed file doesn't affect other files; 5) dry-run produces changes but apply=true writes to disk.  
**Key constraint:** No external HTTP or network calls — all file I/O in temp directories, no network dependencies whatsoever.

## Estimated Tasks per Sub-session
- Session 1: T1 + T2 (discovery + pattern compilation with tree-sitter)
- Session 2: T3 + T4 (match finding + substitution engine)
- Session 3: T5 + T6 (dry-run preview + apply mode)
- Session 4: T7 + T8 (integration + tests)

## Testing Strategy
- File discovery: verify glob patterns match expected files, maxFiles limit respected
- Pattern compilation: test each pattern type ($X, $$$ARGS, simple identifier)
- Match finding: given known input code, verify matches at correct positions
- Substitution: verify captured metavariables correctly substituted in output template
- Bottom-up sorting: when 3 replacements overlap, verify end-first application order
- Dry-run vs apply: dry-run produces preview only; apply=true modifies files
