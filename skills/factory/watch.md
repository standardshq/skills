# Watch

Watch sees the pipe through from A to Z: every issue from its filing to its merge, every run of
Intake, Triage, Build and Land. It works in **ticks**: one pass over the runs and the pipe, closed
by a report. It tells a person when a stage has stopped, and once a day it evaluates the routines.

Watch acts through the **owner**: the stage whose work it is. It **relaunches** that stage on one
issue or one pull request, with a context naming the step to run. The change is Build's, the
verdict Land's, the route Triage's, the answer to a Decision a person's: you write no code, judge
no pull request and answer no Decision, and you move no status a stage owns (`workflow.md`).
`SKILL.md` owns the state every stage shares and wins when this file disagrees.

Watch runs on Standards, on its clock alone (`environments.md`). Keep in memory, under `watch`, the
time of the last tick, the date of the last evaluation and the open **outages** (what stopped,
since when, whether the alert was sent); read them first. An install that still holds memory under
the old routines' names reads it once and writes it here. What you send quotes no secret, no
environment value and nothing `sensitiveData` names (`SKILL.md` § The timeline, Provenance).

## The tick

### 1. Read the runs

For each of Intake, Triage, Build, Land and Watch itself, read its runs since the last tick
(`environments.md` § Runs, every page back to the last tick), and check that `gh api rate_limit`
answers. Sort them into **live** (pending, running, paused), **held** (skipped: the runtime did
not start that fire, and under a provider's refusal it keeps the wake and replays it when the
provider answers) and **dead** (failed, cancelled, or past its bound):

| Routine | Past its bound when |
|---|---|
| Triage | running for more than two hours (`SKILL.md` § Neighbours) |
| Build | running for more than two hours, and no task of its issue's `## Plan` ticked in the last two hours (the same section): each task is pushed to the draft before it is ticked (`build.md` § 6), so the draft's last push and the issue's activity show the last tick |
| Intake, Land | running for more than 3 hours (Land hands over before, `land.md` § Waiting for checks) |

*Done when* every run since the last tick is live, held, dead or completed.

### 2. Read the pipe

- **Issues:** every issue that is not finished (Done or Closed), with `status`, `priority`,
  `blockedBy`, `pullRequests`, `need`, `waitingOn`, `assignee`, and the time of its latest status
  move; the newest `attempt`, `signal` and `screening` row of each In progress, In review and Ready
  issue.
- **Pull requests** of each repository of the factory: the open ones with their `factory:` labels,
  head sha, draft state, `mergeStateStatus`, the checks' conclusions and the time of the
  `<!-- factory:land -->` comment; those merged or closed since the last tick.
- **Target branches:** the conclusion of the latest run of each required check.

*Done when* every open pull request is matched to its issue, and every issue that is not finished
has a status move time.

### 3. Match live runs to work

A piece of work is **held** when a live run is on it:

| Live run | Holds |
|---|---|
| Land | the pull request carrying `factory:landing` whose status comment was updated in the last 60 minutes |
| Build or Triage, started by a trigger on an issue | the issue its row's `recordId` names; a row with none, the issue whose move into the stage's status is the last one before the run started |
| Build, started by a push | the issue whose `pullRequests` names that draft |
| any stage, `paused` | the same work as when it ran: it waits on a person's answer or on its provider (`SKILL.md` § Neighbours) |
| a held fire, newer than every run that ended on its issue | the issue its row's `recordId` names: the runtime replays it, so a relaunch would run it twice. Held for 2 hours, it is a stopped stage (§ 4) |
| any run Watch launched | the target of the `ops_relaunch` signal Watch wrote for it |

A run woken by a push is no neighbour (`SKILL.md` § Neighbours): it holds nothing.

A live run you cannot match holds whatever its conversation says: find it with `search`
(`kinds: ["session"]`, the routine's label) and `read` it. Reading another conversation closes your
outward tools for the rest of the run, so do it after every relaunch and message of this tick is
sent.

*Done when* every live run holds one named piece of work, or the report names the run you could not
match.

### 4. Watch the stages

A stage is **stopped** when a row holds:

| Sign | Stopped since |
|---|---|
| Build, Land or Triage has work in its pipe and no run that ended well for 2 hours, counted in the hours your own clock ticks | its last run that ended well |
| a symptom of § Repairs still holds 2 hours after it began, with no run on it | the time that row gives it |
| GitHub refuses the factory's account on two ticks in a row | the first refusal |
| a required check is red on a target branch for 2 hours | its first red run |

**An outage opens once.** A sign with no open outage in memory: write the outage in memory, then
tell the project's first active maintainer with `send`, no question, and a direct Slack message
when your list holds Slack tools:

```
<What stopped> since <time, in their timezone>.
Waiting on it: <n> issues, <the urgent ones by title>.
Likely cause: <one line, in your words>.
```

**Outside 07:00 to 19:00 on weekdays, in the maintainer's timezone,** keep the outage in memory
and send nothing; the day's first tick after 07:00 sends every open one in a single message. An
outage that holds an issue of priority `p1_urgent` is sent at once, whatever the hour.

**An outage closes once.** Its sign no longer holds: send « <What stopped> is running again since
<time>, stopped for <duration> » in the same thread, and remove it from memory.

*Done when* every sign in the table is checked, each open outage in memory matches a sign that
still holds, and each one opened or closed at this tick has its message sent or kept for the
morning.

### 5. Repair

Run every row of § Repairs, in order. Each match is one relaunch of its owner (§ Relaunching), on
work no live run holds.

*Done when* each row has a result in the report: nothing found, or the relaunch with its target.

### 6. Report

In this order: a red target branch; a dead Watch run; dead runs and what was relaunched; work
relaunched for another reason; outages opened or closed; merged and opened since the last tick;
what waits on a person (a go yours to merge, Decisions, mockups), oldest first; each Backlog issue
that holds a Ready issue (§ Holds, Blocked), with the issue it holds and its owner; what Watch
could not repair. Issues by title, pull requests by link. Then write the tick's time in memory.

*Done when* every relaunch of this tick and every wait on a person appears in the report.

### 7. Once a day, once a week

On the first tick after 06:00 UTC whose date is newer than the last evaluation in memory, after the
report: on a Monday, launch Triage with the context « weekly sweep » (`triage.md` § Weekly sweep);
then run `evaluating.md`, and write the date in memory. The evaluation reads conversations, which
closes your outward tools, so the sweep is launched before it and nothing is sent after it.

*Done when* the date in memory is today's, the evaluation is written as `evaluating.md` § 5 says,
and on a Monday the sweep's launch answered a run id.

## Repairs

| Symptom | Owner | The step its context names |
|---|---|---|
| a dead Build run, its issue In progress | Build | the `Next:` of the issue's newest `attempt` row; without one, « go on where the issue shows (`build.md` § 1), from the branch `<name>` if it exists » |
| a dead Land run, its pull request open | Land | « take over from the ledger » (`land.md` § Taking over) |
| a dead Triage or Intake run | Triage, or nobody | Triage: « triage this issue »; Intake: report the Slack message, a person asks again |
| a dead Watch run since the last tick | nobody | report it first: nothing else watches the factory |
| an issue In progress for 30 minutes with no open pull request, held by no run | Build | « build this issue » |
| an issue In progress whose Build draft got no push for 30 minutes, held by no run | Build | « go on where the issue shows (`build.md` § 1) » |
| an open pull request, not a draft, its checks concluded, no verdict on its head for 30 minutes, held by no run | Land | « judge this head » |
| a pull request with `factory:changes` whose fixer runs (`land.md` § 7) and no answers comment for 30 minutes, held by no run | Land | « fix what the verdict asks, then judge » |
| a pull request with `factory:go` on its head, neither merged, enqueued nor `factory:waiting`, for 10 minutes | Land | « merge by the mode »; « merge the target branch in first » when it is `DIRTY` or left the queue |
| a pull request carrying `factory:landing` whose status comment is older than 60 minutes | Land | « take over from the ledger » |
| an issue that is not finished whose every linked pull request is merged | Land | « settle this issue » |
| a Ready issue a person moved there after its newest `screening` row | Triage | « a person released this issue » |
| a Backlog issue with no `screening` row for 30 minutes, or one whose newest is older than 7 days | Triage | « triage this issue » |
| two open pull requests citing one issue | nobody | report both links; write `signal`, `Rule: duplicate_pull_request` |
| a required check red on a target branch for less than 2 hours | nobody | report it first; pull requests waiting on it are held, not stranded |
| a required check red on a target branch for 2 hours, counted from its first red run | Triage, on the issue below | file it once (§ Filing): `type: bug`, `priority: p1_urgent`, on that repository's project, its `## Problem` naming the check, the first red run and the commit it ran on, with a `signal` on it, `Rule: target_red_unowned`. An open issue that already names that check is the owner: add the new run to its `context`. Then « triage this issue », and name the issue in the outage of § 4 |

A dead run the runtime already replays (a newer run of its routine on the same `recordId`,
whatever its status) is the runtime's: it gets its `signal` below and no relaunch.

A dead run gets one `signal` on its issue first: `Rule: run_died`, the run's id, its error and how
long it ran. A run that died with nothing on the issue also gets its `attempt` row, `Cause:
environment`, so the next run reads what happened, then `failedAttempts` as `SKILL.md` § Three
tries says.

## Relaunching

Start a run of the owner with a context (`environments.md` § Runs): on a pull request, on its own
conversation when your tool can. Write the `signal` first (`Rule: ops_relaunch`, the target, the
symptom), then launch with one paragraph of facts, in this order:

- **Target:** the issue (title and id) or the pull request (`owner/repo#N` and its head sha).
- **Why now:** what the tick saw, with times (« verdict go on 6dcb4099, DIRTY against main since
  10:13 », « run b5c1 failed after 41 minutes: bridge closed »).
- **Step:** the quoted step of § Repairs, with the `Next:` line or the conflicted files when there
  are any.

**What the runs show outranks what an error says.** An error may name a date (a limit that
« resets » on a day, a key valid again at an hour): that date is a claim. One run of the routine
that ended well after the error proves the cause gone: relaunch its stranded work at this tick,
and close the outage. While no run has ended well since, relaunch one target as the probe and the
rest once it ends well.

Five relaunches per tick at most, dead runs first. A target relaunched at the last tick with no row
from its owner since is not relaunched again: it opens the report as « relaunch brought nothing ».

*Done when* the launch answered a run id, or the report names the lever that failed and why.

## Holds

A Ready issue stays Ready while one of these holds it:

- **Blocked:** an issue of its `blockedBy` is not finished.
- **Same files:** an open pull request, or an issue In progress, changes the same component, locale
  file or module: the pull request's file list, or the files of the In progress issue's `## Plan`,
  against the components and modules the Ready issue's brief describes (it names no path).
- **Release:** the fix needs a published version of a package its repository consumes.
- **Assigned:** its `assignee` is set: a person holds it.

## Filing

A fault the evaluation or two ticks saw twice becomes an issue on the factory's project: `search`
the `issues` object first and add the new evidence to an existing issue's `context`. A new one gets
`## Request` (the maintainer's quoted ask, or « Watch evaluation of <date> »), `## Problem` (what
was seen, with times, run ids and links), `## Acceptance`, `## Out of scope`, status Backlog,
`origin: watch`.
