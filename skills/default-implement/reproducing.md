# Reproduce before fixing

1. Reproduce the reported symptom on the unchanged target revision with the smallest deterministic command, test or recorded interaction. Distinguish the reported failure from setup failures.
2. Reduce the case while preserving the trigger. Keep the failing observation and exact environment details safe to share.
3. Rank plausible causes. Change one variable at a time and use an observation that separates the two leading hypotheses. Trace the failure back to the earliest incorrect state.
4. Write a regression check at the affected public seam. Verify it fails for the expected reason on the base, passes after the change and leaves adjacent behavior intact. Remove temporary diagnostics. Document any unverifiable step instead of claiming a reproduction.
