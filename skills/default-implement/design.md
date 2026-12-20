# Design before planning

Start with the exact request, acceptance criteria, decisions, trusted repository guidance and affected callers. Walk the current behavior before proposing a change. For a bug first establish a failing observation with [reproducing.md](reproducing.md).

For a small change, write the smallest design that fixes the behavior. For a material choice compare plausible approaches and their costs. Prefer existing abstractions and remove speculative options. Describe the user-visible result, interfaces, data flow, failure handling and verification seams. For visible changes respect the approved design and account for empty, loading, error and keyboard states.

Identify the most likely trap. Check callers, access rules, migrations, rollback and compatibility where relevant. Separate facts, reversible technical choices and unresolved product decisions. Preserve prior decisions. Return material ambiguity to the routine before implementation.

Keep the spec with the issue. Have an independent reader check that a builder can execute it without guessing. Evaluate the resulting spec against the trusted revision via [evaluate.md](evaluate.md) before committing to a plan.
