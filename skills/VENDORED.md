# Vendored skills

Source: [mattpocock/skills](https://github.com/mattpocock/skills) at commit `4ae2317`, `skills/engineering/<name>/`. Each folder carries the upstream licence as `LICENSE.mattpocock`. The `agents/openai.yaml` files are not vendored.

## implement

- Removed `disable-model-invocation: true`.
- Ticket reference is read through `working-on-issues` instead of "the issue tracker".
- Commits on the issue's branch; states that `executing-issues` opens the pull request.
- Dropped the `code-review` call.

## tdd

- `GLOSSARY.md` and ADRs read via the repository's rules (`working-on-issues`, `scripts/discover-repository.mjs`).
- Seams come from the `## Seams` section of the issue's agent brief instead of being asked of the user; no brief seam means a `decision` checkpoint (`working-on-issues` § Stopping for a person).
- Dropped the pointer to `codebase-design`, which is not vendored.
- Removed the `code-review` reference in "Rules of the loop".
- `tests.md`, `mocking.md` unchanged.

## diagnosing-bugs

- `GLOSSARY.md` and ADRs read via the repository's rules (`working-on-issues`, `scripts/discover-repository.mjs`).
- `scripts/hitl-loop.template.sh` unchanged.

## pr

- `GLOSSARY.md` reference replaced by the repository's rules (`working-on-issues`, `scripts/discover-repository.mjs`).
- `CREDITS.md` kept (Dex Horthy attribution).
- The template opens with the lines `working-on-issues` § Pull requests requires.

## factory

Two sources, each with its licence in the folder (`LICENSE.superpowers`, `LICENSE.mattpocock`):

- superpowers 7.0.2 (the `superpowers` plugin of `claude-plugins-official`): `skills/brainstorming`
  (`SKILL.md`, `builder-check-prompt.md`), `skills/writing-plans/SKILL.md`, and
  `skills/subagent-driven-development` (`SKILL.md`, `references/fix-loop.md`,
  `references/handling-reports.md`, `references/cannot-verify.md`, `references/batching.md`, and
  its three prompt templates).
- mattpocock/skills at commit `4ae2317`, through the four folders vendored above as they stood in
  this repository at `1a5ddaa`: `implement`, `tdd`, `diagnosing-bugs`, `pr`.

`design.md`, from `brainstorming`:

- Adapted to a run with no person in it: every question is put to the issue, the code and the
  repository's rules, and each open point is settled as a fact, as the run's own call, or as a
  call a person may overturn, written under `### Calls made`.
- The first message, the conversation, the playback and the approval gate leave; what they asked
  for (the request said back, what was found, the ground to cover, specific questions, recon,
  the approaches, a text sketch, a throwaway spike) is kept as what the spec must hold.
- The visual companion and its scripts are not carried: a screen owed is a mockup (`mockups.md`).
- The design document is the `## Spec` section of the issue, its headings at `###`, in place of a
  committed file under `docs/superpowers/specs/`.
- Two steps are added on that base: "Walk what the change touches" and "Name the trap".
- The builder check keeps its prompt, with the domain fixed to software and the reader told it
  builds without asking anyone; its "theirs" pile becomes a call the person may overturn.
- From this repository's own `designing-issues` (§ 1, § 3): the three piles, the fresh reader and
  the 200-line bound. From `previewing-features` (§ 1 to § 4): the evidence of a feature's value
  and its debt, written under `### Value and debt` in place of a `preview` row, its `park`
  verdict folded into `reject` with a `Revisit when:` line.

`plan.md`, from `writing-plans`, near verbatim:

- The plan is saved under `## Plan` of the issue, so its title leaves and its headings start at
  `###`; the line naming the executing sub-skill becomes the line that says when a task is ticked.
- Each task's assertions are derived from `## Acceptance` and frozen: one section, an
  **Acceptance** line in the task structure, and one self-review check are added.
- The execution hand-off section leaves, with the announcement line and the worktree line.
- The scope check orders independent subsystems inside the one plan in place of suggesting
  separate plans: the factory creates no child issue.

`tasks.md`, from `subagent-driven-development` (its opening, § Model Selection, § The Task Loop
steps 1 to 5 and § Common Rationalizations) with `references/fix-loop.md`,
`references/handling-reports.md`, `references/cannot-verify.md` and `references/batching.md`
folded in:

- § Final Review and `references/final-review.md` are not carried: the pull request is judged
  once, after Build, by a judge that did not write it.
- The ledger becomes the issue: a task done is ticked under `## Plan` after its commits are
  pushed, rulings, parked findings and deferred minors are lines of the issue's `context`, and
  only the per-run bookkeeping stays in a scratch file. § Setup, `references/resuming.md` and
  `references/preflight.md` are not carried.
- The four reasons to stop for a person become the stops of `build.md`; a red test no fix round
  turned green ends the run on an `attempt` row.
- The scripts `task-brief`, `review-package`, `sdd-workspace` and `sdd-repo` are not carried: the
  brief and the review package are written with plain `git` commands.
- From `implement` and `tdd` § Rules of the loop: § The loop inside a task, which every
  implementer dispatch carries. The assertions it tests are the plan's, and the seam of a test
  is the public interface the plan's test step calls: the stop that asked a person for a seam is
  gone.

`implementer-prompt.md`, `task-reviewer-prompt.md`, `re-review-prompt.md`: copied from
`subagent-driven-development`. Pointers to its model section and its scripts now name
`tasks.md`; mentions of the whole-branch review name the judging of the pull request; "the human
decides" becomes "the controller rules on it"; the implementer template gains a `Rules of the
Loop` placeholder.

`tests.md`: `tdd`'s `tests.md` unchanged, under `tdd`'s own sections on what a good test is,
seams and anti-patterns; the seam is the interface the plan's test step calls. `mocking.md`:
unchanged under a
two-line opening.

`reproducing.md`, from `diagnosing-bugs`: a table places its six phases on Build's steps; "ask
the user" stops the run for a person; the ranked hypotheses are written on the issue in place of
shown to the user; the repository's rules are read through `SKILL.md` § Repository facts.
`scripts/hitl-loop.template.sh` unchanged.

`pr-body.md`, from `pr`, with the text of its `CREDITS.md` as a closing section (Dex Horthy
attribution): the template opens with the lines `SKILL.md` § Pull requests requires and gains
`## Acceptance`, `Rollback:`, `Withheld paths:` and `## Left open`; its guidance speaks of the
reviewer of the pull request in place of the user of a conversation.

In every file: lines wrapped at 100 columns, headings in sentence case, em dashes replaced.

## writing-skills

Not vendored: written for this repository. Its advice on pointers, the place of each piece,
completion criteria and pruning is restated from `productivity/writing-for-agents` of the same
source, in our words and our format. The original text is kept, with its licence, in
`evals/writing-skills/guides/mattpocock.md`, where the bench uses it as a control.

## evals/factory-build/reference

Source: superpowers 7.0.2 (the `superpowers` plugin of `claude-plugins-official`), with its
licence as `evals/factory-build/reference/LICENSE.superpowers`. Copied unchanged apart from
the file names:

- `skills/brainstorming/SKILL.md` as `brainstorming.md`
- `skills/brainstorming/builder-check-prompt.md` as `builder-check-prompt.md`
- `skills/writing-plans/SKILL.md` as `writing-plans.md`

Not a catalog skill: the factory-build bench uses them as its reference arm, the interactive
design session the Build routine is measured against.

## default-implement and default-review

The implementation folder adapts the Factory plan, task loop, reviewer templates, tests and mocking guidance described above. It carries both upstream licences. The two folders each ship the evaluation from this repository's `evaluate` directory as `evaluate.md`, `CHARGES.md` and `SOLO.md` so either skill can run independently.
