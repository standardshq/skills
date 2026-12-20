---
name: default-implement
description: Use only when the Factory has no selected or repository implement method. Implement an authorized issue or a requested fix and verify the resulting revision.
---

# Implement

Check current branches, existing drafts, competing work, acceptance criteria and approved designs. Resolve conflicting requirements before coding. Reproduce a bug on the base revision with a failing check or a reproducible observation. Establish a baseline for other work.

For a new implementation, map each acceptance criterion to a change and a check. Read `skill:evaluate` to assess the spec or plan against the trusted base before coding. Reuse an unchanged evaluation on the same base with the same decisions. Address blockers and reassess the delta. Escalate after three blocked rounds. Resolve each “to fix” finding or explain why it stands.

For a requested correction on an existing pull request, address only confirmed blockers. Skip the spec evaluation and preserve the branch target and unrelated changes.

Resume at the first unfinished task after checking completed work against the branch. Work one task at a time. Test observable behavior, keep mocks at external boundaries and remove temporary diagnostics. Review each diff against the plan, run focused checks and resolve blockers before moving on. Stop on unexpected remote changes.

Run the repository's verification commands at the final revision. Demonstrate visible changes. Summarize the diff, evidence, risks and remaining gaps using the repository template. Return the exact revision and checks for independent review.
