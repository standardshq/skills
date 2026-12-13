# Workflow

The map every factory run follows. A person who customises the workflow edits this file; the
routines follow the edited map.

```mermaid
stateDiagram-v2
  [*] --> Backlog: Intake files it (Slack, a meeting) or a person creates it
  [*] --> InReview: Land tracks an open PR no issue tracked
  Backlog --> Ready: Triage, with an agent brief
  Backlog --> InProgress: Triage launches (autoLaunch, approved and launched)
  Backlog --> Paused: Triage checkpoint, Decision sent
  Backlog --> Closed: Triage closes (refuted, overtaken, duplicate)
  Ready --> InProgress: a person launches
  Ready --> Paused: Triage checkpoint on a released issue
  InProgress --> InReview: Build marks its PR ready on a green gate (Land, if Build left it)
  InProgress --> Paused: Build checkpoint (the feature's spec, design, ruling, stuck, gate red x3)
  InProgress --> Backlog: Build's draft PR closed unmerged
  InReview --> Done: the PR is merged (by Land, or by a person on GitHub)
  InReview --> Paused: Land, no go after 6 rounds
  InReview --> Backlog: every linked PR closed unmerged
  Paused --> Backlog: the answer is a ruling, Triage re-resolves
  Paused --> InProgress: the answer to a Build checkpoint
  Paused --> Ready: a person moves it, recorded as a ruling
  Paused --> Human: the person who answered takes the work
  Paused --> InReview: the answer to a Land checkpoint while its PR is open
  Paused --> Closed: the answer is the exit
  Human --> Ready: a person hands it back
  Done --> [*]
  Closed --> [*]
```

## Statuses and who moves them

Statuses: `backlog`, `paused`, `mine`, `ready`, `in_progress`, `in_review`, `done`, `closed`.
`mine` reads Human on the board: a person keeps the issue. Done is delivered work
(`closeReason: done`); Closed is an issue closed without being delivered (`refuted`, `overtaken`,
`duplicate`, `wont_do`). Finished means Done or Closed. An issue closed before Closed existed may
still be Done with one of those four reasons: read it as Closed. Each pipe is
ordered by `priority`, empty last, then oldest first (`SKILL.md` § One wake, one piece of work).

**Backlog is work Triage owes a pass, and nothing else.** The run that triages an issue takes it
out of Backlog on its verdict: Ready, In progress, Paused or Closed. An issue waits on a person in
Paused, under its open Decision, and work a person sets aside until a date or an event is Closed
with its `Revisit when:` (`decisions.md` § Answer): a status says who owes the next move.

| Stage | Routine | Wake | Pipe | Exits | Decision `need` |
|---|---|---|---|---|---|
| Intake | `intake` | a person's message in the configured Slack channel, or a recorded meeting | the message or meeting that woke it | one Backlog issue per independent request, each citing its source; or a pointer to an existing issue, a question to the person, a decline | none: the reporter is asked in the thread |
| Triage | `triage` | an issue created in Backlog, or an issue whose status becomes Backlog (a ruling's answer sends it there); its clock as the net | the issue of its wake; in a burst of issues created together, and for the net, issues with a `ruling` newer than their last `screening` row, then Backlog issues never triaged, then those due a refresh (`triage.md` § Which issue) | Ready with an agent brief and a `priority`; In progress (§ Launch); Paused, from Backlog, or from Ready on a released issue whose evidence contradicts it; Closed with `closeReason` `refuted`, `overtaken` or `duplicate` | `decision`: a ruling the route depends on |
| Build | `build` | an issue whose status becomes In progress; a push to a draft PR whose body carries `<!-- factory:build -->`; its clock as the net | the issue of its wake, launched (§ Launch), with no open PR or with Build's own draft; one whose PR a dead run left, only to finish the move to In review. The net drains the In progress issues with no open PR or with Build's draft | In review once its PR is linked and ready on a green gate; Paused | `decision` for a feature's spec, a blocking ruling, stuck work, or the gate red 3 times; `design` for a mockup owed before code |
| Land | `land` | a pull request opened, marked ready, merged, closed or dropped by the merge queue, or a workflow a pull request started completing; its clock as the net | the PR of its wake, unless the wake brings nothing (`land.md` § A wake that brings nothing), tracked first (an issue created In review for one no issue tracks, an issue left behind moved to In review). The net drains, in order (`land.md` § 3), yielding only a PR a fresh `factory:landing` holds: a head to judge, every check on it concluded; a ruling to apply, answering a Land checkpoint; a go to retry, neither merged, enqueued nor waiting on a person; after settling every issue whose linked PRs all merged or closed | Done once every linked PR is merged; Backlog when every linked PR closed unmerged; In review after a fix is pushed, or at a go it may not merge (`waitingOn` set, no Paused); Paused | `decision`: no go after 6 rounds |
| Watch | `watch` | its clock, its only wake | the whole factory: every run of the other stages, every issue that is not finished, every open PR | a relaunch of the stage that owns stranded work, an alert or its all-clear to a person when a stage stops, a report, once a day an evaluation, once a week the sweep; never a status a stage owns | none: what waits on a person goes in its report |

**Clocks.** Each routine's clock is set on the routine. A trigger has no hours: an event still
wakes its stage at night and at the weekend.

**The answer.** A Paused issue leaves Paused through the run that asked, on its answer
(`decisions.md` § Answer): Backlog for a ruling, In progress for the answer to a Build checkpoint,
In review for the answer to a Land checkpoint while its PR is open, Human for a person who takes
the work, Closed for the exit. A run never continues its own stage after its question.

**A person's gestures.** Launch (Ready to In progress), release (any move to Ready by a person,
read by Triage as "proceed as last scoped"), taking an issue (to Human), handing it back (Human to
Ready), and any other board move. A routine never makes these moves, except the launches below.

## Launch

Build takes an In progress issue only when the latest move into In progress was a person's, was
Triage's with a `screening` row naming the launch case and its grant, or was the run applying a
person's answer to a Build checkpoint, its `ruling` row written first. Any other move into In
progress is not a launch: leave the status; it is a refusal (`SKILL.md` § Refusals),
`Rule: unlaunched`.

Triage launches in two cases, checked as `triage.md` says: **small and safe**, under the
project's `autoLaunch` switch; **approved and launched**, on a maintainer's answer that, in their
own words, approves the work and asks for it to start. A feature never launches on `autoLaunch`.

Relaunching Build on an issue already In progress, which Watch does, is no launch: the issue keeps
the launch it had.
