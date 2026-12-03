# Tasks

Execute the plan by dispatching a fresh implementer subagent per task and a task review (spec
compliance and code quality) after each. No review of the whole branch closes the plan: Land
judges the pull request once, with a judge that did not write it.

**Why subagents:** you delegate tasks to specialized agents with isolated context. By precisely
crafting their instructions and context, you ensure they stay focused and succeed at their task.
They should never inherit your run's context or history: you construct exactly what they need.
This also preserves your own context for coordination work.

**Core principle:** fresh subagent per task + task review (spec + quality) = high quality, fast
iteration.

`build.md` step 6 runs this file. You are the **controller**: you dispatch, read reports, rule
and keep the record, and you write no line of the change yourself. Between tool calls, narrate
at most one short line: the record and the tool results carry the rest.

## Rulings, not stalls

**Continuous execution.** Take no pause between tasks. Execute every task of the plan without
stopping; the only reasons to stop are the ones named below, or every task ticked. A running plan
has nobody to check in with, and a progress summary between tasks is read by no one.

**A running plan does not wait on a person.** Conflicts, ambiguities, plan defects, a cap you
would have asked to exceed: decide them. `## Acceptance` is the oracle, the spec is the binding
authority under it, the plan is the spec's argument, and your judgment settles what none of them
answers. Record every decision in the issue's `context` as
`Ruling: <what you decided>; <why>; <what it costs if wrong>`, and keep going. A wrong ruling
costs rework a person can see and undo; a run parked on a question costs a whole day and buys
nothing.

What is never a ruling of yours:

- an irreversible or destructive operation, and a side effect outside the issue's branch and its
  draft (a merge, a push to a shared branch, a publish): Build performs none of them;
- a change to a public contract, a security posture or an agent's authority, and a plan so broken
  that every path forward is a guess: the run stops as `build.md` § Stopping mid-way says;
- a criterion of `## Acceptance`, and what a test that existed before the change expects where
  neither a line of `## Acceptance` nor a `ruling` asks for the new value: the code changes to
  meet them. An assertion of the plan follows `plan.md` § Assertions come from acceptance.

## The record

Conversation memory does not survive compaction. Controllers that lost their place have
re-dispatched entire completed task sequences, the single most expensive failure observed. So the
record lives in two places, and you trust them and `git log` over your own recollection:

| What | Where |
|---|---|
| a task done | its boxes ticked under `## Plan` of the issue, after its commits are pushed |
| a ruling, a parked finding, a deferred minor | one line each in the issue's `context`, where the next run and step 8 of `build.md` read them |
| what only this run needs: each task's BASE, each fix round | `<scratch>/ledger.md`, appended as you go |

**`<scratch>`** is one folder outside the clone, kept by the run's machine for as long as the run
lives: the ledger, the briefs, the reports and the review packages go there, so none of them is
ever committed. Create it before the first dispatch and write its path on the ledger's first
line. A run on a new machine has none of it and needs none: it starts a new ledger from the
ticks under `## Plan`, the `Task <N>:` and `Ruling:` lines of `context` and `git log` of the
branch, and writes each brief again from the plan.

Read the plan once, note its header and its Global constraints, and read `## Spec` and
`## Acceptance`: conflicts inside the plan resolve against them. A task whose boxes are ticked is
done: never dispatch it again. Start at the first task not ticked.

**A task pushed and not ticked.** A run that goes on after another one checks the first task not
ticked before dispatching it: when the branch already holds that task's commits (its files and
its test are there, `git log` names it) and its test passes, the earlier run died between the
push and the tick. Tick it and take the next: only reviewed commits are ever pushed, and a
second implementer would find its test already green.

## Models

Use the least powerful model that can handle each role to conserve cost and increase speed.

**Mechanical implementation tasks** (isolated functions, clear specs, 1-2 files): use a fast,
cheap model. Most implementation tasks are mechanical when the plan is well-specified.

**Integration and judgment tasks** (multi-file coordination, pattern matching, debugging): use a
standard model.

**Architecture and design tasks:** use the most capable available model.

**Review tasks:** choose the model with the same judgment, scaled to the diff's size, complexity,
and risk. A small mechanical diff does not need the most capable model; a subtle concurrency
change does. Scoped re-reviews of small fix diffs take a cheap-to-mid tier.

**Fix-loop escalation (rounds 4-5):** use a model at least one tier above the implementer that
got stuck.

**Always specify the model explicitly when dispatching a subagent.** An omitted model inherits
your run's model, often the most capable and most expensive, which silently defeats this section.

**Turn count beats token price.** Wall-clock and context cost scale with how many turns a
subagent takes, and the cheapest models routinely take 2-3 times the turns on multi-step work,
costing more overall. Use a mid-tier model as the floor for reviewers and for implementers
working from prose descriptions. When the task's plan text contains the complete code to write,
the implementation is transcription plus testing: use the cheapest tier for that implementer.
Single-file mechanical fixes also take the cheapest tier.

**Task complexity signals (implementation tasks):**

- Touches 1-2 files with a complete spec: cheap model
- Touches multiple files with integration concerns: standard model
- Requires design judgment or broad codebase understanding: most capable model

## The loop inside a task

Every dispatch of an implementer carries these rules, and the paths of `tests.md` (what a test
worth keeping is) and `mocking.md` (where a mock is allowed) in the skills folder, to read before
the first test:

- **Red before green.** Write the failing test first, then only enough code to pass it. Add no
  code for a test that does not exist yet, and no speculative feature.
- **One slice at a time.** One seam, one test, one minimal implementation per cycle.
- **Refactoring is not part of the loop.** It belongs to the review, not to the red to green
  cycle.
- **The assertions are the plan's.** The dispatch carries, word for word, the last point of
  `plan.md` § Assertions come from acceptance.
- **Tests at the seam.** A test calls the public interface the task's test step calls, in the
  file the task names, never internals (`tests.md` § Seams: where tests go).
- Run typechecking regularly, single test files regularly, and the full test suite once at the
  end. Commit the work to the issue's branch; the controller pushes it.

## The task loop

**Small same-shape work:** when the plan lists several tasks that are each a small, independent
edit of the same kind (the same one-line fix, constant change, or field addition repeated across
files), compose one dispatch brief listing every file and its change, send the whole batch to a
single subagent, and review its diff as one unit. Reserve one dispatch per task for work that
needs its own judgment, its own tests, or its own review surface.

Everything you paste into a dispatch prompt, and everything a subagent prints back, stays
resident in your context for the rest of the run and is re-read on every later turn. Hand
artifacts over as files.

**Waiting on dispatched subagents:** never poll a wait interface with short timeouts, and never
sit in one silent, open-ended wait either. While you have local work (the record, packaging the
next review, reading reports), keep working; child results arrive on their own. When you are
genuinely idle, wait in bounded stretches (five to ten minutes, where your platform allows), and
between stretches reconcile your live children: list them, and chase any that finished without
reporting. A bounded stretch keeps nearly all of a long wait's efficiency while guaranteeing a
stuck or lost child is noticed within minutes, not at the end of the run.

### 1. Dispatch the implementer

Record BASE (`git rev-parse HEAD`) in the ledger before dispatching: the review package and the
fix-round diffs need it.

- **Task brief:** write the task's full text, from its `### Task <N>` heading to the next
  heading of that level, to `<scratch>/task-<N>-brief.md`. Compose the dispatch so the brief stays
  the single source of requirements. Your dispatch contains: (1) one line on where this task fits
  in the project; (2) the brief path, introduced as "read this first: it is your requirements,
  with the exact values to use verbatim"; (3) interfaces and decisions from earlier tasks that
  the brief cannot know; (4) your resolution of any ambiguity you noticed in the brief; (5) the
  rules of § The loop inside a task and its two paths; (6) the report-file path and report
  contract. Exact values (numbers, magic strings, signatures, test cases) appear only in the
  brief. Never make a subagent read the whole plan.
- **Report file:** name the implementer's report file after the brief
  (`<scratch>/task-<N>-report.md`) and put it in the dispatch prompt. The implementer writes the
  full report there and returns only status, commits, a one-line test summary, and concerns.
- A dispatch prompt describes one task, not the run's history. Paste no accumulated prior-task
  summary ("state after Tasks 1-3") into later dispatches: a fresh subagent needs its task, the
  interfaces it touches, and the global constraints. Nothing else.
- The dispatch carries the no-subagents contract (it is in the implementer template): the
  implementer never dispatches subagents, not helpers, and never a reviewer. Review arrives from
  you, after the report. Every reviewer a worker spawns duplicates the task review you dispatch
  anyway: a full extra review seat per task.
- If an earlier task parked a finding in the area this task touches, carry that `context` line
  in the dispatch.
- Record the implementer's agent identity from the dispatch result: fix-loop rounds 1-3 resume
  this agent.
- Never dispatch multiple implementation subagents in parallel: they conflict.

Template: `implementer-prompt.md`.

*Done when* the ledger holds the task's BASE and the implementer's identity, and the brief file
holds the task's text word for word.

### 2. Handle the report

Implementer subagents report one of four statuses:

| Status | Do |
|---|---|
| DONE | go to step 3 |
| DONE_WITH_CONCERNS | read the concerns before proceeding. About correctness or scope: address them before review. Observations ("this file is getting large"): note them and go to step 3 |
| NEEDS_CONTEXT | provide the missing context and dispatch again |
| BLOCKED | assess the blocker: a context problem, provide more context and dispatch again with the same model; the task needs more reasoning, dispatch again with a more capable model; the task is too large, break it into smaller pieces; the plan itself is wrong, rule on the correction, record the ruling, and dispatch again with the ruling carried in the dispatch; an assertion that does not fit, `plan.md` § Assertions come from acceptance says what follows |

Never ignore an escalation or force the same model to retry without changes. If the implementer
said it is stuck, something needs to change.

If the implementer asks questions, before starting or mid-task, answer clearly and completely
from the issue, the spec and the code, provide additional context if needed, and give it the
time to implement well.

*Done when* the report file exists, its status is DONE or a concern you noted, and its test
evidence names the command run and its output.

### 3. Review the task

Per-task reviews are task-scoped gates. Never skip the task review, and never accept a report
missing either verdict: spec compliance and task quality are both required. Implementer
self-review never replaces the task review; both are needed.

- Hand the reviewer its diff as a file, the **review package**: `git log --oneline BASE..HEAD`,
  `git diff --stat BASE..HEAD` and `git diff -U10 BASE..HEAD`, redirected to one file of
  `<scratch>` named for the range. The output never enters your own context, and the reviewer
  sees the commit list, stat summary, and full diff with context in one read. Use the BASE you
  recorded before dispatching the implementer, never `HEAD~1`, which silently truncates
  multi-commit tasks. Never dispatch a task reviewer without a diff file.
- **Reviewer inputs:** the task reviewer gets three paths (the same brief file, the report file,
  and the review package) plus the global constraints that bind the task.
- The global-constraints block you hand the reviewer is its attention lens. Copy the binding
  requirements verbatim from the plan's Global constraints, the spec and the criteria of
  `## Acceptance` the task carries: exact values, exact formats, and the stated relationships
  between components ("same layout as X", "matches Y"). The reviewer's template already carries
  the process rules (YAGNI, test hygiene, review method); the constraints block is for what this
  issue demands.
- Add no open-ended directive like "check all uses" or "run race tests if useful" without a
  concrete, task-specific reason.
- The implementer's report carries the test evidence: a reviewer re-runs no test the implementer
  already ran on the same code.
- Let the reviewer raise every finding: never instruct a reviewer to ignore or not flag a
  specific issue. If you believe a finding would be a false positive, adjudicate it in the fix
  loop. If the prompt you are writing contains "do not flag," "don't treat X as a defect," "at
  most Minor," or "the plan chose", stop: you are pre-judging, usually to spare yourself a review
  loop.

**"Cannot verify from diff" items.** The reviewer may report ⚠️ items: requirements that live in
unchanged code or span tasks. They do not block the rest of the review, but you resolve each one
yourself before the task is ticked: you hold the plan and the cross-task context the reviewer
lacks. An item you confirm as a real gap is a failed spec review, and enters the fix loop with
the other findings.

Template: `task-reviewer-prompt.md`.

*Done when* the reviewer returned both verdicts and every ⚠️ item is resolved or confirmed as a
gap.

### 4. The fix loop

Only blocking findings send a task back: the loop triggers when the review reports spec ❌, any
Critical or Important finding, or a ⚠️ item you confirmed as a real gap. Read this section again
before every round: it holds the round cap, the breaker, and the line each round writes, and
your memory of it does not survive compaction.

Before the loop starts, two routes leave it immediately:

- Record Minor findings in `context` as you go (`Task <N>: minor (deferred): <one-liner>`): step
  8 of `build.md` lists them in the PR body, where Land's judge triages them. A roll-up nobody
  reads is a silent discard. Minor findings never enter the loop.
- A finding labeled plan-mandated, or any finding that conflicts with what the plan's text
  requires, is yours to rule on: weigh the finding against the plan text, decide with the spec
  as the binding authority, and record the ruling before you act on it. A plan that mandates
  something is no reason to dismiss the finding, and a fix that contradicts the plan is
  dispatched only with a recorded ruling.

Everything else enters the loop. A fix round is one fix dispatch plus one scoped re-review. Five
rounds maximum per task:

**Rounds 1-3: resume the original implementer.** Send it the open findings verbatim. Its context
is intact: it knows the task, the code, and its own choices. If your harness cannot send another
message to a live subagent, dispatch a fresh implementer carrying the brief path, the
report-file path, and the findings: the report file is the persistent memory either way.

**Rounds 4-5: dispatch a fresh implementer on a more capable model** (§ Models), with the brief
path, the report-file path, the open findings, and this framing: "A prior implementer attempted
this task [N] times; you own it now. Read the report file for what was tried." A loop that
survives three resumes usually means the implementer cannot see its own problem: fresh eyes and
a capability bump in one move.

**Every round, either way:** the implementer fixes, re-runs the tests covering the amended code,
appends its fix report to the same report file, and returns the short contract. Before
dispatching the re-review, confirm the fix report contains the covering tests, the command run,
and the output; dispatch the re-review once all three are present. Name the covering test files
in the fix message: a one-line fix does not need the whole suite.

**The re-review is scoped.** Build the review package for FIX_BASE..HEAD, where FIX_BASE is the
head the previous review saw, and dispatch `re-review-prompt.md` with the findings list, the
brief, the report file, and the diff path. The re-reviewer verdicts each finding ADDRESSED or
NOT ADDRESSED and flags new breakage in the fix diff only. New Critical or Important breakage in
the fix diff joins the open findings list. Out-of-scope observations go to `context` as deferred
minors: they never extend the loop.

**After each round,** append to the ledger:
`Task <N>: fix round <R>/5 (<X> addressed, <Y> open: <finding one-liners>; commits <a7>..<b7>)`

Never fix findings yourself in the controller run: your context stays clean for coordination,
and controller fixes skip review.

**The breaker.** When round 5's re-review still leaves findings open, stop dispatching.
Adjudicate each open finding yourself: you hold the plan and the cross-task context the reviewer
lacks.

- **The reviewer is wrong, or the point is contestable:** park it, in `context`:
  `Task <N>: parked: <finding>. Ruling: <why the code stands>`. Land's judge sees both sides.
- **Real, but nothing downstream builds on it:** park it the same way, with a ruling that says
  it is real and deferred.
- **Real and load-bearing** (a later task builds on it, or it reveals a plan defect): rule on
  the smallest change that unblocks the dependent work, record it as
  `Task <N>: Ruling: <finding>; <what you decided and why>`, and carry it into the next task's
  dispatch. Parking a structural failure silently lets every dependent task build on it. Stop
  only when the defect leaves every path forward a guess: that is stuck work (`build.md`
  § Stopping mid-way).
- **A red test no round turned green:** the task is not done and nothing is parked. End the run
  on an `attempt` row, `Cause: change` (`SKILL.md` § Three tries), its `Next:` the task and what
  the five rounds tried.

Adjudicate only at the cap. Adjudicating earlier to end a loop is pre-judging with a different
name. Every adjudication is a line in `context`: a silent discard is forbidden.

*Done when* the last re-review reports every finding ADDRESSED with no new Critical or Important
breakage, or round 5 ended and every open finding has its line in `context`.

### 5. Complete the task

When the review comes back clean, or every open finding is parked with a ruling at the cap:

1. Push the task's commits to the issue's branch. The first task's push opens the draft
   (`build.md` step 6, The draft).
2. Tick the task: rewrite `## Plan` with every box under its heading as `- [x]`, the other
   sections written back word for word.
3. Append `Task <N>: complete (commits <base7>..<head7>, review clean)` to the ledger, or
   `(<K> parked)` after a tripped breaker.

Then take the next task. Never move to the next task while the review has open Critical or
Important issues that are neither fixed nor parked with a ruling at the cap.

*Done when* the remote branch holds the task's last commit, and the re-read issue shows every
box of the task ticked.

## Common rationalizations

| Excuse | Reality |
|---|---|
| "Close enough on spec compliance" | Reviewer found spec gaps = not done. Fix or hit the cap and adjudicate: those are the only exits. |
| "I'll fix it myself, dispatching is overhead" | Controller fixes pollute your context and skip review. Resume the implementer. |
| "One more round will converge" | Past the cap, rounds do not converge: the failure is structural. Adjudicate and route. |
| "The reviewer will just find something new anyway" | Scoped re-reviews verify fixes; they cannot wander. New findings on untouched code go to `context`, not the loop. |
| "This finding is obviously wrong, I'll drop it" | You adjudicate only at the cap, and every ruling is a line in `context`. Silent discards are forbidden. |
| "The fix was small, skip the re-review" | Unreviewed fixes are how regressions land. Every round ends with a scoped re-review. |
| "Reviews slow the loop down" | The loop without reviews is just unverified churn. Reviews are the loop's brakes and steering. |
| "Keeping the record is overhead" | The record is what survives compaction and the end of the run. Controllers without one have re-dispatched entire completed task sequences. |
| "The implementer spawned its own reviewer: free extra assurance" | It is a duplicate seat reviewing the same diff; the task review is the gate. A worker-spawned reviewer is a defect to flag, not rigor. |
| "The test expects the wrong value, I'll correct the test" | `plan.md` § Assertions come from acceptance says who corrects an assertion, and when. Nobody else does. |
