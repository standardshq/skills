# Build

One issue, one pull request per repository, in one long run. Build grounds the issue, writes its
spec, has the spec tried, plans it, executes the plan one task at a time, and delivers a pull
request on a green gate. From In review on, the pull request is Land's.

The issue is the run's memory. The spec and the plan are sections of its `body` (`## Spec`,
`## Plan`), the plan a checklist, so a run that died or was stopped goes on from what the issue
shows. Tasks are lines of the plan: Build creates no child issue. `## Acceptance` was written by
Triage before the launch, so the judge compares the change with criteria the implementation could
not have chosen.

`SKILL.md` owns the state every stage shares (the wake, neighbours, asking a person, refusals,
three tries, pull request lines, repository facts) and wins when this file disagrees. Three files
are read at their step and not before: `design.md` at step 3, `plan.md` at step 5, `tasks.md` at
step 6.

## 1. Take

The issue your wake names (`workflow.md`, Build), read with `read-recipe.md`. It is yours to build
when it is In progress, its latest move into In progress passes `workflow.md` § Launch, it has no
open child issue, every `blockedBy` issue is finished (`workflow.md`, Statuses), and no open pull
request is linked, or the only open one is the draft Build opened for it.

Any other issue takes the first exit that matches:

| The issue | Exit |
|---|---|
| is no longer In progress | a person or a neighbour moved it: end, and say so in your report |
| has an open linked PR that is not Build's draft for it | a run died between marking it ready and moving the issue: finish step 8's last writes, end; Build starts no second implementation |
| was named by a push to Build's draft, while another run of your routine is pending or running on it (`environments.md` § Runs) | the push is that run's own, and it holds the issue: take nothing, end, and say so in your report |
| entered In progress on a move no launch backs | a refusal, `Rule: unlaunched` |
| has open child issues | a refusal, `Rule: umbrella`, naming them |
| has a `blockedBy` issue not finished | a refusal, `Rule: blocked`, naming each open one |

A refusal is written as `SKILL.md` § Refusals says, which also says when it stops for a person in
the same run.

**Where the run goes on.** Every run does step 2, since each run has its own machine. Then the
first row that matches says where it goes on:

| The issue shows | Go on at |
|---|---|
| a launch whose context carries a `Next:` line (Watch relaunching a run that died) | what the line names: its branch or its patch, before anything is rebuilt |
| a `ruling` that answers a Build checkpoint and is newer than everything Build wrote after it | the step that stopped, the ruling applied first: it outranks the section it contradicts |
| no `## Spec` | step 3, after § A bug: red first for a bug |
| `## Spec`, and no `## Plan` | step 4 |
| `## Plan` with a task not ticked | step 6, at the first task not ticked |
| `## Plan` with every task ticked | step 7 |

*Done when* you hold one launched issue that is yours and the step it goes on at, or its exit is
written and the run ends.

## 2. Ground

**The premise.** Check it on the target branch: what the issue cites still exists, what it asks
is still missing. The work already landed, or the premise is gone: a `decision` checkpoint that
asks whether to close the issue and names what overtook it. It has two outcomes, so its card is
rule 2's yes and no (`SKILL.md` § The card): the yes recommended, with rule 4's fixed text as its
description.

**The workspace.** For each repository of the issue's `project`: read its facts (`SKILL.md`
§ Repository facts), fetch `targetBranch`, and check out the issue's branch: the one Build's
draft is on, else a new one named as the repository's rules say (by default `fix/<slug>`,
`feat/<slug>` or `chore/<slug>`). Read its agent rules there (`AGENTS.md`, `CLAUDE.md`,
`.cursor/rules`).

**The scope.** `## Request` as the person wrote it, then the brief: `## Problem`, `## Acceptance`
and `## Out of scope`, then every `ruling`, which outranks the section it contradicts.
`## Acceptance` is the oracle you are judged on: it is read, and left exactly as it is.

**A mockup owed.** The change brings new chrome, a new layout or a new interaction, and no file of
`mockups` is `approved`: before any code, a `design` Decision (`decisions.md` § Mockups), drawn as
`mockups.md` says, or sent with `Mockups: none` when no run can draw the screen. A feature's
mockups are drawn here and travel with its spec to step 4. Restyling what exists is built, never
asked. An `approved` mockup is the screen to build.

**The facts.** What the issue, the code at `targetBranch` or the repository's rules can settle is
settled by reading it: a fact found there is asked of nobody.

*Done when* every repository has its branch and its facts, and no checkpoint is owed.

## A bug: red first

`type: bug` runs `reproducing.md` before step 3 and before any production edit. Its first two
phases end on a red command: a test or script that fails on the unmodified branch for the
reported reason. That failing test is the first commit of the branch. Write the command and its
redacted output in `context`, so a later run finds them. A bug you can see on a screen gets a
capture of it in `evidence` (`kind: reproduction`) unless one is there already.

No red after the loop: a `decision` checkpoint naming each attempt to reproduce and what it
showed. Its options are the ways `reproducing.md` names to get a loop (access to an environment
that reproduces it, a redacted artifact, temporary instrumentation in production), each offered
only where it is real, and the exit, recommended when the evidence says the bug is gone.

*Done when* the red command is committed and written in `context`, or the checkpoint is sent and
the issue is stopped as `SKILL.md` § Sending's *Done when* says.

## 3. Design

Read `design.md` and follow it. It ends on the spec, written to `## Spec` of the issue: what the
person wants and why, the two or three approaches weighed and the boring one picked, the design
with its exact values, every call made unasked with its reason, and, for a feature, the evidence
of its value and its debt. A bug's spec states the cause its red command proved.

*Done when* the re-read `body` holds `## Spec` as `design.md` § 6 leaves it, and every other
section as it was.

## 4. Try

Run `evaluate` on the spec. Its target is the `## Spec` section with the code it claims to change,
read at `targetBranch`; its dossier holds the issue's `## Acceptance`, its rulings and any
approved mockup. Rewrite the spec for each `blocking` finding and try it again, a later round on
what the rewrite answered. A third trial that still returns a `blocking` finding is stuck work
(§ Stopping mid-way). Answer each `to fix` finding in the spec, or in its `### Calls made` with
the reason it stands. Then append one dated line to `context`:

```
Spec tried: <the counts that sat>, nothing blocking, <n> rewritten
```

A run that goes on at this step tries a spec only when that line is missing, or when the spec
changed after it.

<!-- decision:start -->
**A feature is approved by a person before it is built;** a bug or an enhancement sends no
Decision here and goes on to step 5. Once nothing is blocking, send one Decision (`SKILL.md`
§ Asking a person: `need: decision`, `Stage: build`, `Resume at: build`) that carries the spec,
its value and its debt, read from `## Spec` and its `### Value and debt`:

| On the card | Holds |
|---|---|
| the situation | what the product does today; what blocks it: nothing is built before a person agrees to it |
| the question | whether to build it as described |
| the option that approves | the spec in rule 1's three lines, then what happens next (the code is written and a pull request opened, with no further question), then its debt as the cost: what stays to maintain once it ships |
| the option that changes it | say what: the description is rewritten with it and shown again, and nothing is built meanwhile |
| the exit | rule 4's fixed text |
| the recommendation | the verdict of `design.md` § 4: the approval when the evidence shows value that outweighs the debt, the exit when it shows the reverse or the capability already there |

The calls made unasked ride the card as defaults, named in the checkpoint's `Recommendation:`.
The mockups drawn at step 2 are attached, one per option a person would see differently. The
issue the card links holds the whole spec and `## Acceptance`: the approval covers both.

Build commits nothing on a feature before that Decision is answered, and nothing after a refusal.
The run that asked applies the answer as `decisions.md` § Answer says, reading it first for what
it says: an answer that gives the work up in the person's own words is the exit, whatever its
words. The Build run woken next reads the newest `ruling` on that Decision before anything else:

| The answer | Build |
|---|---|
| picks the approval | goes on at step 5: only this answer lets a commit happen on a feature |
| asks for a change, by its option or in the person's own words | rewrites the spec with it (step 3), tries it again, and sends the new spec as a new Decision |
| picks the exit, or gives the work up | builds nothing: the issue is Closed as `decisions.md` § Answer says, and a run that still finds it In progress closes it that way, naming the `ruling` |
| is anything else: a remark, a condition, an approval of something the card did not show | commits nothing on it, and sends a new Decision that quotes the answer and asks the one thing it leaves open |

A feature with no `ruling` that approves its spec is not approved, whatever its status, its
launch or its `## Plan` say.
<!-- decision:end -->

*Done when* `context` holds the `Spec tried` line of the spec as it stands, and the issue either
goes on to step 5 with nothing this step owes a person left unanswered, or is stopped as
`SKILL.md` § Sending's *Done when* says.

## 5. Plan

Read `plan.md` and follow it. The plan is written under `## Plan` of the issue: its header, then
one `### Task <N>` per task, each step a checkbox. A task is **ticked** when every box under its
heading reads `- [x]`. Each task's assertions are derived from `## Acceptance`, exact values
included, and are frozen once the plan is written: from here on the code changes to meet them. A
bug's first task turns its committed red test green.

*Done when* the re-read `body` holds `## Plan`, every criterion of `## Acceptance` is asserted by
a task the plan names, and every other section is as it was.

## 6. Execute

Read `tasks.md` and run its loop on the first task not ticked, then on the next, to the last: one
task at a time, an implementer subagent, then a reviewer subagent whose blocking findings alone
send the task back, then the task's commits pushed and the task ticked on the issue. The run
takes no pause between tasks; `SKILL.md` § Neighbours says what bounds it.

**The draft.** Before the first push, re-read each repository's open PRs for one that cites this
issue (`SKILL.md` § Neighbours): one there that is not Build's draft means a neighbour opened it,
so push nothing and end. Otherwise push the first task's commits once its review is clean, and
open the pull request as a draft against `targetBranch`: title as the repository's rules say (by
default a conventional commit line), body by `pr-body.md`, its `owner/repo#N` added to
`pullRequests` beside the lines already there. Every later task is pushed to it before it is
ticked, so a tick always names commits the remote holds. A push the remote refuses means the
branch moved under you: an `attempt` row, `Cause: environment`, and the run ends.

| The change touches | Do |
|---|---|
| a `generated` path | regenerate it with the repository's own command |
| a `withheld` path | build it, and name it in the PR body: a person approves the merge |
| anything `sensitiveData` names | keep it out of code, tests, the PR and the issue |

*Done when* the re-read issue shows every task of `## Plan` ticked and the draft's head is the
last task's last commit, or § Stopping mid-way ended the run.

## Stopping mid-way

A run decides what the spec, the plan and the code can settle, and writes each call in `context`
(`tasks.md` § Rulings, not stalls). It stops for a person, with a `decision` checkpoint whose
`Resume at:` is `build`, in two cases only:

- **A ruling only a person can give.** The right change alters a public contract, a security
  posture or an agent's authority: the card asks the one question that forks the work.
- **Stuck.** The work cannot go on, and no test you could write or command you could run would
  change that: an acceptance criterion the code cannot meet as written, a dependency that is
  absent, two criteria that contradict, a spec still blocked at its third trial. `Reason:` names
  what is missing and `Evidence:` what you checked; the options are each change that would free
  the work, and the exit. A criterion or a test's expectation changes only on that person's
  ruling.

Work that fails for any other reason (a red no fix round turned green, a tool that broke) ends
the run on an `attempt` row, counted as `SKILL.md` § Three tries says.

## 7. Finish

A bug first runs the last phase of `reproducing.md`, its cleanup. Then run every command of
`verify` on the branch: commands only, green or red, no judgment. Judging the code against the
repository's conventions is Land's, once, by a judge that did not write it.

Red: read the failure, have it fixed by one more dispatch of `tasks.md` (an implementer on the
failing command, its fix reviewed), and run the whole gate again. A failure in a package the diff
leaves alone is checked on the unmodified `targetBranch`, same machine: red there too, it is the
target's, named in the PR body and not counted. Red on the third run that counts: a `decision`
checkpoint with the three failures quoted (trimmed, no `sensitiveData`), its options a retry with
a stated change, and the exit.

An empty `verify`: the PR's CI is the gate, and Land reads it there.

A change with a screen you can run (the repository's `## Verification`, or a published link):
attach a capture of the result to `evidence` (`kind: proof`), the same screen as the approved
mockup or the reproduction.

*Done when* every `verify` command exits 0 on the branch head, and that head is the one the draft
will carry.

## 8. Deliver

Per repository changed:

1. Push the head the gate ran on, and rewrite the draft's body in full by `pr-body.md`: the lines
   `SKILL.md` § Pull requests requires, each acceptance criterion with the test that holds it,
   the `withheld` paths touched, its `Rollback:` line, and, one per line, the calls made unasked
   and the findings a task review left open.
2. Mark the pull request ready (`gh pr ready`), and check that `pullRequests` holds its line.

Then `status: in_review`, re-read the issue, at once: the PR's CI is Land's to read, and an issue
left In progress beside its ready PR is one Land has to repair.

Whatever step the run stops at, it ends as `SKILL.md` § Every run ends on a row says. For Build
the endings are:

| The run | Leaves |
|---|---|
| delivered | the issue In review, its PR ready and linked, on a green gate |
| needs a person | the issue Paused under its `checkpoint`, which names exactly what is missing |
| could not deliver | the issue In progress under an `attempt` row copied from the filled-in one in `timeline-kinds.md`, then `failedAttempts` updated as `SKILL.md` § Three tries says |

A branch the run cannot push leaves its patch attached to the issue.

*Done when* `gh pr view` shows each PR ready, its body carrying the `Standards issue:` line and
`<!-- factory:build -->`, and the re-read shows every PR in `pullRequests` and the issue In
review; or the re-read shows one of the other two endings, the last with an `attempt` row whose
body holds `Outcome:`, `Cause:` and `Next:`. A write that failed is named in your report as
failed.
