---
name: default-implement
description: Use only when the Factory has no selected or repository implement method. Implement an authorized issue or a requested fix and verify the resulting revision.
---

# Implement

Use only the files in this folder for the default method. Follow the trusted repository instructions and the calling routine's permissions.

1. For a bug, establish a failing baseline with [reproducing.md](reproducing.md).
2. For new work, use [design.md](design.md) and evaluate the spec via [evaluate.md](evaluate.md). Reuse a verified unchanged spec. Address blockers and return unresolved choices to the routine.
3. Follow [implement.md](implement.md) to plan, implement, review and verify the change. Use [plan.md](plan.md) for decomposition and [tasks.md](tasks.md) for execution and recovery. Each task needs an independent review before completion.

For a correction on an existing pull request, skip design and planning. Use the correction path in [implement.md](implement.md). Never start a second implementation or merge.
