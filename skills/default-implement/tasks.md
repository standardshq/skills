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

The controller coordinates the work. The calling routine owns all writes to the issue,
draft and remote branch. Honor its scope, retry limits, decisions and permissions.
Proceed between reviewed tasks without a new launch. Stop on changed requirements,
a conflict with a human decision, missing authority or a material design choice.
Resolve reversible technical details from the criteria, spec and trusted code.
Capture the reason for each choice. Never change acceptance to fit the implementation.

## Resume

Read the latest plan and remote revisions. Preserve all unrelated sections.
Keep a temporary ledger in a private folder outside the clone (`<scratch>`).
Record the repository, base, head, review verdict and checks per task. The durable
checkpoints are the boxes under `## Plan` and the issue evidence. Reconcile both
against the remote branch before resuming. If a reviewed task landed before its
box was ticked, verify its exact head, independent review and tests before marking
it complete. Without proof, review the existing diff before redoing any work.

## Models

Use the available orchestration tools within the routine's permissions. Select an
available model suited to each task when supported. Keep the reviewer independent.
Read each template before dispatch. Give the worker access only to the scoped
brief, relevant source and evidence. Never pass credentials or private histories.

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

- Record Minor findings in `context` as you go (`Task <N>: minor (deferred): <one-liner>`): the routine lists them in the PR body, where Land's judge triages them. A roll-up nobody
  reads is a silent discard. Minor findings never enter the loop.
- A finding labeled plan-mandated, or any finding that conflicts with what the plan's text
  requires, is yours to rule on: weigh the finding against the plan text, decide with the spec
  as the binding authority, and record the ruling before you act on it. A plan that mandates
  something is no reason to dismiss the finding, and a fix that contradicts the plan is
  dispatched only with a recorded ruling.

Everything else enters the loop. A fix round is one fix dispatch plus one scoped re-review. Five
rounds maximum per task, subject to the routine’s stricter retry and budget limits. Never start another dispatch after reaching a limit.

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
Record any unresolved finding with supporting evidence. If a concern is refuted,
explain why and obtain a clean independent verdict before completion. Defer only
minor observations with no impact on the agreed criteria or later tasks.
A failing check, unresolved blocker or exhausted retry budget leaves the task
incomplete. Return the evidence to the routine. Never park a required fix to advance.

### 5. Complete the task

After both verdicts pass, verify the exact head and test evidence. Have the routine
push only the reviewed commits to the authorized branch and confirm the remote
revision. Tick only the completed task under `## Plan`, preserving concurrent edits.
Record the range, checks, review and any deferred minor observations. Read back the
checkpoint before starting the next task. A rejected push or stale head leaves the
task open. After the last task, run the final repository checks and hand off to
independent pull request review.
