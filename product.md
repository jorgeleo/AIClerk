# Product definition

## Core Design Principles
1. Sequential subtask decomposition with explicit checkpoints
Break into small and manageable step subtasks. Each outputs: (a) what it did, (b) a verification signal (pass/fail + diff), and (c) state for the next step. This prevents the "I started working on X but the context window drifted to Y" problem.

2. A filesystem-native memory system, not prompt-based

plan.json — structured task tree with current node pointer
artifacts/ — outputs of each subtask (code diffs, test results, design docs)
state/ — key-value store for variables the agent needs to track across steps
This is more reliable than trying to cram context back into prompts.

3. Two-agent loop: planner + executor
The planner decomposes and verifies; the executor runs code/tests. They communicate through filesystem, not shared state. This gives you:

Planner can reason about what without being bogged down by implementation details
Executor is focused on correctness of each step

Tool routing (git, file read/write, maybe a browser if needed)
