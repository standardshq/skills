# Implement the plan

Use [plan.md](plan.md) to turn the agreed spec into ordered, testable tasks. Keep the plan in the existing issue. Include the repository, exact files, interfaces, acceptance criteria and checks in each task. Keep dependent work sequential and avoid creating child issues for implementation steps.

Run [tasks.md](tasks.md) with a fresh implementer and an independent reviewer per task. The routine owns authorization and the issue record. Adapt dispatch to the available tools and granted capabilities. If independent review is unavailable, report the unmet gate. Never claim an independent review based on a self-check.

Read [tests.md](tests.md) and [mocking.md](mocking.md) before writing tests. At each public seam run one failing check, implement the smallest passing change and refactor under green checks. Run focused tests and type checks throughout. Respect the repository's verification policy for changes that cannot be tested automatically.

For a correction requested during review, use only its confirmed scope and the affected checks. Preserve the existing plan and target. Return the new revision for independent judgment.

On completion verify the final remote head for each repository. Summarize evidence against each acceptance criterion, unresolved risks, rollback and remaining checks. The routine handles the draft, handoff and any required decision.
