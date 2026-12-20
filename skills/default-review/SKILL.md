---
name: default-review
description: Use only when the Factory has no selected or repository review method. Review an exact pull request revision and record an independent verdict.
---

# Review

Pin the pull request base and head. Gather the issue, acceptance criteria, decisions, approved designs, diff, tests, required checks and review threads. Verify authorship and judge independently from the implementation report.

Reuse an existing verdict only when the revision and relevant feedback are unchanged. For a new verdict read `skill:evaluate` and apply it to the pinned revision. Check every acceptance criterion. A failed required check blocks delivery. Distinguish missing evidence from a passing check.

Report ranked findings, proof, outstanding checks and a verdict for the exact revision. Withhold approval if evidence is insufficient. Recheck the head and feedback before reporting. A new revision requires a fresh judgment. Leave fixes, approval and merge actions to the calling routine.
