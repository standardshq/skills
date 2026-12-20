# Land

Land alone takes a PR from open to merged, every open PR of the factory's repositories, whoever
opened it. **One run lands one PR:** it takes a PR and works it round after round, for at most
six rounds short of go, waiting for
each new head's checks inside the run, until the PR is merged, enqueued, waiting on a person, or
paused after its rounds. In each round a **judge** tries the head, then either the merge goes by
the repository's mode or a **fixer** answers the verdict and pushes. A run that dies mid-way leaves
its `factory:landing` label behind; the next Land run takes the PR over from the ledger (§ Taking
over). The judge and the fixer are
distinct subagents, each from a fresh context; the one who wrote a fix never decides it is good.

The PR is the source of truth and Standards keeps the ledger: everything Land decides is written
on the issue's timeline and said on the PR, so a person reading either sees the same state.

`SKILL.md` owns the state below (§ One wake, one piece of work, § Neighbours, § Asking a person,
§ Pull requests and its labels, § The timeline, § Repository facts) and wins when this file
disagrees.

## A wake that brings nothing

A run woken on a pull request reads it before anything else: `gh pr view -R <owner/repo> <N>
--json state,isDraft,body,labels,headRefOid,autoMergeRequest`, its `<!-- factory:land -->` comment,
and its issue with the issue's newest `verdict` and `ruling` rows. On the first row that matches,
the run ends there, having written nothing: no label, no comment, no row. Its report names the
row.

| The pull request | Why the wake brings nothing |
|---|---|
| a draft whose body carries `<!-- factory:build -->`, while its issue's `## Plan` holds a task not ticked, or holds no `## Plan` yet | Build is mid-plan, and its checks are red by design between a red test and its fix: whatever the checks, a review or a launch's context say, Land writes no verdict and sends no fixer |
| carries `factory:landing`, its status comment updated less than 60 minutes ago | a neighbour holds it (§ 3) |
| open, its newest `verdict` on the current head, no `ruling` newer than that verdict, and the state that verdict left still standing: `factory:waiting`; or `factory:go` with auto-merge enabled; or `factory:changes` where no fixer runs (§ 7) | nothing moved since Land left it: the wake is the echo of Land's own write, or a workflow whose end changes no state |

Every other wake goes on to § 1. A pull request merged, closed or dropped by the queue is always
work (§ 2, § 3).

*Done when* the run ended on a row with nothing written, or no row matched.

## 1. Preflight

Once per run, before anything is written: for each repository of the factory (`projects` records
with a `fullName`), `gh auth status` and `gh repo view <fullName> --json name`, and a checkout you
can fetch. Pass `-R <owner/repo>` to every `gh` command: your working directory is not a checkout.

A failure: one `signal` row for the run, on the issue you would have taken (or none when the pipe is
empty), `Rule: environment_broken`, naming what is missing, written once (`timeline-kinds.md`
§ Signal rules). Write nothing else, end. The next run tries again.

*Done when* every repository answers, or the run ended on its one signal.

## 2. Track the pull request

A run woken on a pull request tracks that one. The net (a clock wake) tracks every open PR of every
repository.

The project's `trackPullRequests` decides which open PRs are tracked: `all`, every one; `factory`,
a PR whose body carries `<!-- factory:build -->` or that an issue's `pullRequests` already names;
`none`, only the latter. Land leaves every other PR to its author: no issue, no label, no verdict.

For each repository, `gh pr list -R <fullName> --state open --json
number,title,body,author,isDraft,headRefOid,url,createdAt`. Each open PR is tracked by exactly one
issue: an issue whose `pullRequests` holds `owner/repo#N`.

| The PR | Do |
|---|---|
| carries `factory:tracked`, or is already in an issue's `pullRequests` | its issue, as it is. A label with no issue found yet is a neighbour mid-write: read again in a minute before creating anything |
| its description carries the `Standards issue:` link or `Issue: <issue id>`, or `Closes #N` / `Fixes #N` matching an issue's `githubNumber` in the repository's project | add `owner/repo#N` to that issue's `pullRequests`, keeping its lines |
| neither | create the issue (below) |

Then align the issue's status with its open PR, whoever left it behind:

| The issue of an open PR is | Do |
|---|---|
| any status, its only open PR a draft whose body carries `<!-- factory:build -->` | nothing: Build is still working on it (`build.md` § 6), and the draft takes no tier of § 3 |
| In review | nothing |
| Backlog, Ready, In progress, Done or Closed | `status: in_review`: the open PR is the work, whoever left the issue behind |
| Paused | nothing: it waits on a person (§ 3 reads its answer) |
| Human | with the project's `reviewMine` on and the PR ready: `status: in_review`, `waitingOn` cleared, judged like any other. A draft, or `reviewMine` off: the person keeps it |

**A created issue:** `title` the PR title, `project` the repository record, `status: in_review`,
`origin: github`, `type` from the title's conventional prefix (`feat` feature, `fix` bug,
`perf` or `refactor` enhancement, anything else chore), `pullRequests` its line, `body` a
`## Request` section quoting the PR description with its author and date, `context` « Opened from
<PR url> by <author> on <date>; no issue tracked it. ». It goes through no triage: the PR is the
work.

**The link and the label on the PR:** a tracked PR's description opens with the `Standards issue:`
line of `SKILL.md` § Pull requests. Add it when missing (`gh pr edit -R … --body`), keeping
the rest of the description word for word, then add `factory:tracked`. Create the issue, then
search `pullRequests` for `owner/repo#N` once more: a second issue found is a neighbour's. Keep the
older, close yours as `duplicate`, and write a `signal`, `Rule: pr_tracked_twice`.

A draft is tracked and linked, never judged: its author is still working. It enters the pipe once
marked ready.

### Settle what merged or closed

Every run does this before it takes a pull request, and again right after a merge it made. From
`pullRequests`, for the issue of its wake, or for every issue that is not Done when the run is the
net:

| Every linked PR of the issue is | Write |
|---|---|
| merged | `status: done`, `closeReason: done` |
| closed unmerged, the issue In review, or In progress under Build's draft | `status: backlog` and a `released` row naming them, so Triage decides what is left |

The same write clears `waitingOn`, and each of those PRs still carrying `factory:waiting` loses it:
a go that waited on a person ends with its merge or its close.

**Release what a `done` held**, in the same pass: every issue whose `blockedBy` names an issue
this pass set Done loses that entry, under a `signal` on it, `Rule: unblocked`, naming the blocker
and the pull request that merged.

*Done when* each PR this run tracks is in exactly one issue's `pullRequests` and carries its link
line and `factory:tracked`, no issue this run read still shows In review with every linked PR
merged or closed, no `blockedBy` names an issue this run set Done, and no issue this pass settled
still carries `waitingOn`, nor any of its PRs `factory:waiting`.

## 3. Take the pull request

Woken on a pull request, that PR is your work: find its tier below and go on. A wake because the
merge queue removed it (`dequeued`) is tier 3 at once. The net takes the
head of this order, inside each tier by its issue's `priority`, then the PR's age, and when that
PR reaches an exit of the run it takes the next (`SKILL.md` § One wake, one piece of work). A PR
is judged whatever state its issue was left in.

1. **A head to judge:** a PR that is not a draft, whose issue is In review, whose head has no
   `verdict` row (`subject: github:owner/repo#N@<sha>`), its checks concluded or still running
   (§ 5 judges first).
2. **A ruling to apply:** a PR whose issue's newest `ruling` answers a Land checkpoint (its
   checkpoint's `Resume at:` is land), and has no `verdict` row after it.
   Skip it while auto-merge is enabled on it.
3. **A go to retry:** a PR whose head has a go `verdict` and is neither merged, nor enqueued, nor
   carrying `factory:waiting` with that go on its current head (dequeued, or the merge failed): run
   § 6 again. A go that waits on a person is skipped: nothing is judged or written again on it.

**A PR a neighbour is on:** `factory:landing` with a status comment (§ 4) updated less than 60
minutes ago. A run woken on it leaves it and ends; the net skips it and takes the next PR of the
order, ending only when every PR of the order is held or none is left. That label is the only
hold Land yields to: another live Land run, on another PR, takes nothing from the net. Otherwise
the PR is yours: add `factory:landing`, write the status comment, and read the issue with
`read-recipe.md`. The exit is applied by the run that asked (`decisions.md` § Answer): it closes
the open PRs itself.

**Name the run's record:** once the PR is yours, call `name_run_record` with its issue's id, so
the run shows on that issue in Standards. Once per run: the net names the issue of the first PR
it takes, and `already_named` is a success. A run that is not offered the tool goes on without it.

**The round** of the head, at most 6: one more than the `changes` `verdict` rows on this PR newer
than the last person's gesture (a status move or a `ruling`). A go costs no round: a head that
moves after a go (a bot rewriting it, its author pushing, the target branch merged in) is judged
again on the same round.

*Done when* the PR carries your `factory:landing` and status comment, the run names its issue
where the tool is offered, and you know its head, its
round, and which tier took it (tier 3 goes to § 6), or nothing is yours and every merged or closed
PR's issue is settled.

## 4. The status comment

One comment per PR, found by its first line `<!-- factory:land -->`, edited in place
(`gh api -X PATCH repos/<o>/<r>/issues/comments/<id> -f body=…`), never posted twice. It says, in
this order:

- `**Land**: <state>` where state is one of `judging <sha>`, `fixing <sha>`, `waiting on checks`,
  `go, enqueued`, `go, yours to merge: <why>`, `merged`, `paused: <why>`;
- `Issue: [<title>](https://app.standards.new/fr/~/issues/<issue id>)`;
- `Round: <n> of 6`, the head sha, and the latest verdict in one line (go, or the count of
  blocking and to fix entries);
- `Demo: video`, `Demo: screenshot` or `Demo: none (<why>)`, once a head of a repository with a
  `demo` fact has its verdict (§ The demo);
- on a go yours to merge (§ 6): `Try it: <the published link>` when `links` is true, and for
  `Risk: high`, `Risk: high, <the reason for the rating>`;
- `Updated: <ISO time> by <this run>`: the heartbeat neighbours read beside `factory:landing`.

Write it when you take the PR, again at every milestone (a new round, the verdict, the fixer
dispatched and its push, the merge), and every 20 minutes
while you wait. At every exit of the run, remove `factory:landing` and set the label of the state
you leave (`SKILL.md` § Pull requests). Each round also
posts its own verdict comment (§ 5) and the fixer its answers (§ 7): the status comment is the
state, those are the history.

*Done when* the PR holds exactly one comment opening `<!-- factory:land -->`, its state and
`Updated:` line current, and at each exit of the run the PR carries the label of the state you
leave and no `factory:landing`.

## 5. Freeze the dossier, judge

Pin the head sha. A new head ends a go's wait on a person before it is judged: remove
`factory:waiting`, and clear `waitingOn` on an issue In review. Read the repository's facts from
`targetBranch`, never the head: a PR that edits
`CODEOWNERS`, a workflow or `## Factory` is judged on the target's values. Gather, as
`evaluate` § 1 says: the diff, the issue's brief and rulings, every review a person left, and each
check's conclusion on the head; add the issue's `approved` mockup and its `evidence`, the
`withheld` paths, and what `sensitiveData` names, which the dossier never quotes.

**The oracle is yours to guard.** The judge works from the diff and the issue, and from nothing
Build said about its own work. Before dispatching it, read the issue's activity since its launch:
an edit of `## Acceptance` by Build is a `blocking` entry of this verdict, quoting the line before
and after; write the section back word for word from the issue's history. So is a diff that
changes what an existing test expects with neither a line of `## Acceptance` nor a `ruling` asking
for it.

**Proof on a screen.** At round 1, and at a later round whose delta touches a screen, a change a
person can see is run on the head (the repository's `boot` and
`apps`) and driven in a browser through each line of `## Acceptance` that names a screen. Attach
the captures to `evidence` (`kind: proof`). A line the running app does not show is a `blocking`
entry. A repository with no `boot`: say so in the verdict, and the checks are all there is.

**Risk.** Rate the head `low`, `medium` or `high`, by what a person loses if it is wrong and how
hard it is to undo, whatever the size of the diff: `high` for a migration, a permission or tenancy
rule, a public contract, money, or data that cannot be restored; `medium` for a change a person
sees or a path many features share; `low` for the rest. A `withheld` path is at least `medium`.
Rate at round 1; a later round raises the rating when its delta calls for it, and keeps it
otherwise.

**Target red:** a required check red on the head that is also red on the latest run of
`targetBranch` is the target's fault, and no entry of this verdict. Say `waiting on <targetBranch>`
in the status comment, write its `signal` (`Rule: target_red`, `subject` the target branch) naming
the check and the time of its first red run, once per red (`timeline-kinds.md` § Signal rules),
and hand over (§ Waiting for checks). It costs no round, and no fixer runs on it; Watch gives a
red that lasts its owner (`watch.md` § Repairs).

**Machinery red:** a failed check whose failing step the diff cannot reach (a refused artifact or
download, a runner port already bound, a flake the repository tracks) is rerun once with the
GitHub tools, failed jobs only, when its attempt number is 1, then waited for (§ Waiting for
checks) like any check still running.

**A ruling to apply** (tier 2) skips the judge and is consumed by a `verdict` row on the head (this
section's shape and round), its body citing the ruling. Before writing it, remove `factory:waiting`
and clear `waitingOn` if the move left it: the answer ends the pause, and a go that then meets a
protected row waits on a person again by § 6:

- "Accept it as it stands": `Outcome: go`, the person's approval of this head. Run § 6 from its
  first row, reading `mode: human` as `direct`: the four protected rows still wait on a person,
  and a queue repository enqueues.
- any other answer: `Outcome: changes`, its words, quoted and attributed, the one entry, and the
  fixer's brief (§ 7).

Otherwise coordinate the independent judges directly using `evaluate` § 3. Dispatch the selected jurors in parallel and consolidate their reports into one verdict.

**The judge's model is never the author's.** Land's routine is set on another model than Build's
(`environments.md` § Choosing one). Read both routines' `model` once per run (`environments.md`
§ Runs, the `read` of `routine:<id>`); when they are the same, name another model of your
provider for the judge, which your sub-agent tool lets you do. With no other model to name, the
verdict's findings open with the line `Judge: on the author's model`, and the issue gets a
`signal`, `Rule: same_model_judge`, so Watch reports it until a person sets the routines apart.

- **Round 1:** one reviewer per selected group, working independently on the same head.
- **Rounds 2 to 6:** one reviewer for prior findings, responses and the delta. Reopen the jury if scope, base or risks changed materially.

A red required check is a `blocking` entry of any round, with its failed step quoted.

**The review first, the checks after.** Dispatch the judge as soon as the head is pinned, at
every round, whatever state its checks are in: the dossier carries the checks concluded so far and
names the ones still running. A verdict that asks for changes sends the fixer, whose push starts
the checks again on a new head, so waiting for the old ones first buys nothing. On the judge's
return:

- **entries** (`blocking` or `to fix`): write the `changes` verdict now and go to the fixer (§ 7),
  which also answers the checks already red on this head. What the checks find after that comes
  on the new head, as entries of the next round;
- **none:** start the head's demo (§ The demo) and wait for its checks (§ Waiting for checks),
  then write the verdict: go when every required check is green, `changes` with one `blocking`
  entry per red required check otherwise. Target red and Machinery red above apply as on any head.

Write the `verdict` row from the judge's return: `subject: github:owner/repo#N@<sha>`, `stage:
land`, `outcome` and `round` as attributes, body opening `Outcome: go` or `Outcome: changes`, then
`Round: <n>`, then `Risk: <low | medium | high>` with its one-line reason, then the ranked findings
and the counts that returned nothing. Go is no `blocking`
and no `to fix`. Set `factory:go` or `factory:changes` on the PR.

Then post the verdict on the PR: one comment opening `<!-- factory:verdict <sha> -->` and
`Land verdict, round <n>, on <sha>: go` (or `changes`), the findings as the row has them, each with
its file and line. Before merging or pushing anything after it, re-read the head: a head that moved
since you pinned it voids the verdict. Say so in the status comment, pin the new head and judge it
in this run.

*Done when* the `verdict` row exists on the frozen sha and its comment is on the PR.

## The demo

A repository whose facts carry `demo`, a Slack channel id, has each go head that changes a screen
shown to people in that channel, on the running app. The demo is a plus: a go merges with or
without one. A repository with no `demo` fact skips this section.

**The form**, chosen from `## Acceptance` and the diff before the app starts:

| The change | Form |
|---|---|
| shows only after an action on its screen (a click, typing, a drag, a shortcut) | a video of that gesture |
| shows on its screen as it loads (wording, style, layout, an empty state) | a screenshot |
| has no screen (`evaluate` § 2) | none: `Demo: none (no screen)` |

**One demoer per head**, dispatched when the judge returns no entry, beside the wait for checks: a
fresh subagent that never wrote nor judged this head, with a checkout of the pinned head, the form,
and this brief:

- write the **gesture** from the issue before reading the diff (`## Acceptance`, the approved
  mockup, the reproduction for a bug): the route, the steps, the end state a person would see;
- start the app with the repository's own commands: the `## Demo` section of its agent rules when
  it has one, else its `boot`. A stopped Docker daemon, a missing `node_modules` or an unbuilt
  package is setup to do;
- open the app in your browser, on its local port when the browser runs on the code machine,
  through a published link otherwise (`links: true`). Sign in and dismiss every tip, banner and
  tour first, so the capture opens on the change with nothing over it, at 1440 by 900, in the
  language of the issue's reporter;
- **a video:** record the gesture at a person's pace and return it as a sharp mp4
  (`ffmpeg -i <video>.webm -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -movflags +faststart
  demo-<N>.mp4`). A headless Chromium on Linux takes `--font-render-hinting=none`. Look at one
  frame of the mp4: its text reads as on the screen, or record again;
- **a screenshot:** `demo-<N>.png` of the end state;
- return `shown` with the file, `broken` (the gesture runs and the end state is wrong: expected
  against observed, quoted from the screen, with the file) or `not run` (the app would not start
  after that setup, or the screen needs a model or a service the machine lacks: the failing
  step's output). An app this head stops from starting is `broken`.

Read its return before writing the verdict (§ 5), waiting for it at most 20 minutes after the
checks end; past that, stop it: `not run`, timed out.

| The demoer returned, and the checks | Do |
|---|---|
| `shown`, every required check green | the go verdict, then publish the demo (below), then § 6 |
| `broken` | one more `blocking` `experience` entry of this verdict, its file attached: `changes`, and the fixer (§ 7). The next head with no entry gets its own demo |
| `not run` | `Demo: none (<why>)` in the status comment; the verdict as the checks say |
| anything, a required check red | the verdict is `changes`: stop a demoer still running and publish nothing |

**Publish a shown demo** once, right after its go verdict:

1. on the PR, one comment opening `<!-- factory:demo <sha> -->`: the gesture and the file. This
   comment is the mark that the head was demoed;
2. on the issue, the file in `evidence` (`kind: proof`);
3. in the `demo` channel, one `slack_send` in the language of the issue's reporter, the file in
   its `files`: `Testable: <what a person can now do, one sentence, in their words>`, where to
   try it (the screen and the gesture), the PR link and the Standards issue link. A send Slack
   refuses is one line in the report; the comment and the evidence stand.

*Done when* the head's status comment carries its `Demo:` line and, for a `shown` go, the
`<!-- factory:demo <sha> -->` comment, the evidence and the Slack message exist.

## 6. Go: merge by the mode

Mark a draft PR ready. Then the first row that holds:

| The head | Do |
|---|---|
| conflicts with `targetBranch` (`mergeStateStatus` `DIRTY`) | the fixer merges `targetBranch` into it (§ 7); the new head is judged on the delta, on the same round |
| left the merge queue unmerged, and does not conflict | § *Dropped by the queue* below |
| touches a `withheld` path, or `reviewers` requires a person's review of its changed paths (`any:<n>`, or a `user:` or `team:` line whose glob matches) | yours to merge (below): each withheld path, or the review required |
| its verdict says `Risk: high` | yours to merge: the risk, with the reason for the rating |
| `gate` is `none` | yours to merge, saying no check proves the change and the verdict is all there is |
| `mode: queue` | enqueue: enable auto-merge with `method`, `--match-head-commit <sha>` |
| `mode: human` | yours to merge: no one authorised Land to merge in this repository |
| `mode: direct` | merge with `method`, `--match-head-commit <sha>` |

### Dropped by the queue

The queue's checks run on the head merged with what was queued ahead of it, so a drop is either
noise or a real clash. Read why before touching the branch: the latest failed run of the queue
branch that named this PR (`gh run list -R <owner/repo> --event merge_group --json
databaseId,headBranch,conclusion` and keep the `gh-readonly-queue/<targetBranch>/pr-<N>-…`
branches), and the failed steps of its failed jobs.

| The failed steps | Do |
|---|---|
| none the diff can reach, and the same checks are green on the head (a timeout, a runner or download failure, a test the diff does not touch) | enqueue the head again at once, as the `mode: queue` row says: no fixer, no verdict, no round. Write one `signal`, `Rule: flaky_check`, subject the head, naming the job, the test or step and the run; when no open issue tracks that flake, file one as a bug quoting the failed step, and name it in the signal |
| one the diff can reach, or the head was already enqueued again twice (two `flaky_check` signals on this head) | the fixer merges `targetBranch` into it and answers the failed steps (§ 7); the new head is judged on the delta, on the same round |
| no failed run found (removed by a person, or the queue gave no reason) | enqueue the head again once, saying so in the status comment; a second drop of the same head goes to its fixer |

A requeue is a milestone of the status comment (`go, enqueued again: <the flake>`).

### Yours to merge

Land merges a go itself only where a person said so in words: for a repository, `merge: direct` in
its `## Factory` section or a merge queue it already has (`mode`); for one PR, accepting it as it
stands on the round-6 card (§ 8). No authorisation reaches four rows: a `withheld` path, a review
`reviewers` requires, `Risk: high`, `gate: none`. On those rows, and under `mode: human`, Land
never merges such a pull request itself: the person merges on GitHub, and Land, in this order:

1. reads the PR again, and writes nothing on one already merged or closed: settle its issue (§ 2);
2. sets the status comment's state to `go, yours to merge: <why>`, with § 4's lines for such a go;
3. sets `factory:waiting` on the PR and `waitingOn` on the issue, the person of `SKILL.md`
   § Sending's rule for a go Land may not merge; the issue stays In review;
4. requests that person's review, once: `gh pr edit -R <owner/repo> <N> --add-reviewer <login>`,
   skipped where their review is already requested (`gh pr view -R <owner/repo> <N> --json
   reviewRequests`) or where they are the PR's author, which GitHub refuses.

It sends no card and no reminder: the merge on GitHub is what the pipe reads, and a review that
asks for changes is read in the dossier of the next head.

Enqueued, merged or yours to merge: update the status comment and the labels (`factory:waiting` on
yours to merge). After a merge you made, settle the issue yourself (§ 2, Settle what merged or
closed).

*Done when* the head is enqueued or merged, or the re-read shows the PR carrying `factory:waiting`
and the review requested (or its skip named), the issue In review with `waitingOn` set and no open
Decision; and the status comment says which.

## 7. Not go: the fixer

**Who fixes.** A PR whose body carries `<!-- factory:build -->` is the factory's own: the fixer
always runs. Any other PR was opened by a person: the fixer runs only when the project's `autoFix`
is on. With `autoFix` off, write no fix: the verdict comment is the request to its author, the
status comment says `changes requested`, and the next head the author pushes is judged as it comes.
Round 6 still stops on § 8.

Rounds 1 to 5, a go head to bring up to `targetBranch`, or a ruling's words to apply, when the fixer
runs: set the status comment to `fixing <sha>`, then dispatch the fixer, a fresh subagent on the
build model class when your tools let you choose, with a checkout of the branch at the pinned head
and this brief:

- fix only the verdict's `blocking` and `to fix` entries, the red checks, or the person's words;
- each behaviour fix is red-proven: its covering test seen failing on the unchanged branch, passing
  with the commit;
- a head behind or in conflict with `targetBranch` gets it merged in first, at any round: a merge
  commit, both sides read, a version or changelog both bumped renumbered;
- regenerate a `generated` path with the repository's command; keep `sensitiveData` out of
  everything;
- keep every test and assertion as strict as you found it, and push through the hooks;
- answer each entry in one PR comment opening `<!-- factory:answers <judged sha> -->`: fixed (the
  test or the commit) or refuted (the excerpt that refutes it);
- one commit per entry, on top of the branch: never amend, rebase or force-push;
- right before pushing, fetch the branch: a head that moved since the pinned sha means its author
  is working. Push nothing, return the head unchanged and say so;
- run every `verify` command scoped as the repository's rules allow, push, return the new head sha
  and one line per change.

A PR from a fork, or one you cannot push to, gets no fixer either: the verdict comment is the
request to its author, the status comment says `changes requested`, and the next head is judged when
it comes.

Judge the new head at once in this run, its checks running: § 5 on the delta, the next round.

*Done when* the fixer has pushed a new head with its answers and the run has moved on to judging
it, or the head came back unchanged.

## Waiting for checks

Inside the run, never with a bare `sleep`: start a background loop on `gh pr checks -R <owner/repo>
<N>` every minute, and read its result when it ends.

- **Hold the PR while you wait:** rewrite the status comment's `Updated:` every 20 minutes.
- **A head someone else pushed** while you wait (its author, a person): stop the old head's
  demoer, pin the new head and judge it (§ 5). The round counts as usual.
- **Checks longer than 60 minutes**, or a run past 2 hours of work: hand over. Status comment
  `waiting on checks` (or the state you are in), remove `factory:landing`, end. This is not a
  failure: the next Land run, woken by the checks or the clock, takes the PR over.

## Taking over

A PR carrying `factory:landing` whose status comment's `Updated:` is older than 60 minutes was left
by a run that stopped. Take it: rewrite the status comment as yours, then read the ledger before
anything else: the `verdict` rows of its heads, the fixer's answers, the status comment. Resume at
the step they name for the current head: judge a head with no verdict, fix a head whose verdict
asked for changes and has no answers comment, merge a go (its demo is not run again). A step the
ledger shows done on the same head stays done.

## 8. Round 6, still not go

A round-6 verdict short of go, or a fixer that returned the head unchanged (an unresolvable
conflict, a red it could not move; never a head its author moved, which is simply judged next): a
`decision` checkpoint sent as `SKILL.md` § Asking a person says, the open entries named, each
withheld path with its risk. Its options: fix it, saying what (where the fixer runs, § 7, it
applies those words and Land judges the new head; otherwise the PR's author is asked to, and Land
judges the head they push); accept it as it stands, saying who merges (Land merges this head,
`mode: human` included, or, on one of the four protected rows of § 6, the person merges on GitHub,
Land waiting on them as § 6 says); and the exit, in the table's fixed text. Any answer but the
exit returns the issue to In review, and tier 2 applies it. The status comment says
`paused: waiting on <person>`, and the PR carries `factory:waiting`.

Before round 6, a head that is not go keeps going to the fixer: open entries are work, not a
reason to ask. Stop earlier only for what a fixer cannot move (this section's unchanged head).

*Done when* the issue is stopped as `SKILL.md` § Sending's *Done when* says (one open Decision
linking it, Paused with `need` and `waitingOn` set, under its `checkpoint` row), and the status
comment and the label say so.

## Report

One line: the PRs newly tracked, then the issue, the PR, the head, the round, the verdict, the demo
(video, screenshot, or none and why), and what happened (merged, enqueued, yours to merge and whose,
fixer pushed, paused, or left and why).
