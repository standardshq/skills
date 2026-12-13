# Timeline kinds

Every row: `issue`, `kind`, `project` (the issue's), `stage` (the routine whose run writes it:
`intake`, `triage`, `build`, `land` or `watch`), `body`, and `subject` where the table names one.
A routine reads a row back from its `body`: it opens with the labelled lines the table lists, one
`Label: value` per line, then prose a person reads. The **Attributes** column names what the row
also sets as attributes, the same value as its labelled line, so rows are counted by query.
Stored rows may carry an older stage name or a kind no longer written (`preview`, `progress`):
`SKILL.md` § The timeline says how to read them.

| `kind` | Written by | `subject` | Body opens with | Attributes | Means |
|---|---|---|---|---|---|
| `screening` | Triage | `github:owner/repo@<sha>` of the default branch read | `Verdict:` ready, close or checkpoint; `Scripts:` the exit code of each of Triage's three scripts on this issue (`triage.md` § 5); `Ruling consumed:` the `ruling` row, or none; `Launch:` small and safe or approved and launched, with its grant, when it launched; `Size:` small, standard or full | `outcome` the verdict | what the issue asserts, re-resolved against today's branch, and the route taken |
| `checkpoint` | the run that sent a Decision | `decisions:<id>` | the labelled lines of `SKILL.md` § The checkpoint row | `round` for a Land checkpoint | a run stopped for a person |
| `ruling` | the run that asked, or the sitting, on an answer; Triage, for a person's move to Ready | `decisions:<id>`, or none for a move | `Decision-maker:`, `Recorded by:`, `Source:` (`decisions:<id>` and the date, or the conversation and its date), `Resume at:`; `Superseded by:` the gesture, when one came first | none | a person's answer, quoted verbatim under the question, with the defaults taken unasked one per line. A move to Ready is written as "proceed as last scoped", with who moved it and when |
| `attempt` | the run that could not deliver; Watch, for a run that died without a row | the PR or branch head, when there is one | `Outcome:` failed or timeout; `Cause:` change or environment; `Next:` what the next run should do | `outcome` | a failed execution: what was tried, why it failed, what to try next. Only `Cause: change` increments `failedAttempts` (`SKILL.md` § Three tries) |
| `verdict` | Land's judge, never the author | `github:owner/repo#N@<sha>` | `Outcome:` go or changes; `Round:` 1 to 6; `Risk:` low, medium or high | `outcome`, `round` | the judgement of one PR head, its findings ranked |
| `released` | Land, when every linked PR of an In review issue, or Build's draft of an In progress issue, closed unmerged | none | `Closed:` the PRs, unmerged | none | work given back to Triage |
| `signal` | any run noticing a broken rule | what it is about, when any | `Rule:` a name from the list below | `rule` | something slipped through the structure |

## Signal rules

One name per fault, so a fault is counted. Use the name that fits; a fault none fits gets a new
short name, added here in the same change.

**A signal is written once per fault.** Before writing one, read the issue's newest `signal` of
that `rule`. When it names the same subject and no row or person's gesture after it shows the
fault gone, the fault is already written: write nothing, and name that row in your report. A
fault that ended and came back is a new one. `run_died`, `ops_relaunch`, `flaky_check` and
`unblocked` name an event, so each event has its row.

| `rule` | The fault |
|---|---|
| `environment_broken` | a tool, a clone, a login or a file the run needs is missing |
| `unlaunched` | an issue In progress whose move no launch backs (`workflow.md` § Launch) |
| `umbrella` | an issue Triage or Build took that has open child issues, whatever their `origin` |
| `blocked` | an issue In progress with a `blockedBy` issue not finished |
| `blocked_by_backlog` | an issue left Ready while a `blockedBy` issue sits in Backlog, routed by nobody (written by Triage) |
| `unblocked` | Land removed a `blockedBy` entry because that blocker reached Done |
| `no_owner` | a Decision or a go with no active maintainer to receive it |
| `two_runs` | two neighbours on one issue or one pull request |
| `pr_tracked_twice` | one pull request in two issues' `pullRequests` |
| `duplicate_pull_request` | two open pull requests for one issue |
| `merged_unjudged` | a pull request merged with no go verdict on its merged head |
| `fix_after_merge` | a fix pushed or owed on a pull request already merged |
| `decision_unsendable` | a Decision the run owed and could not send |
| `unroutable_ruling` | a `ruling` whose `Resume at:` names no stage that can take it (written by Triage) |
| `target_red` | a required check red on the target branch itself; `subject` the branch, `github:owner/repo@<branch>`, so one red has one row per waiting issue |
| `same_model_judge` | a verdict written by a judge on the model that wrote the head (written by Land) |
| `target_red_unowned` | a target branch red for 2 hours with no issue that owns the repair (written by Watch, on the issue it files) |
| `flaky_check` | a check red on a step the diff cannot reach, twice |
| `run_died` | a run that failed or was interrupted with its work unfinished (written by Watch) |
| `ops_relaunch` | Watch relaunched a stage on work no live run held, with its context |

## A `ruling` row, filled in

```
kind:     ruling
subject:  decisions:<id>
body:     Decision-maker: <person>
          Recorded by: <routine>
          Source: decisions:<id>, answered <date>
          Resume at: <stage>

          **<the question as asked>**

          > <the answer, verbatim>

          Taken as recommended, unasked: <one line each, or "none">.
```

## An `attempt` row, filled in

Every line is filled; `Cause:` is one of the two words. The run that writes the row then updates
`failedAttempts` as `SKILL.md` § Three tries says, and re-reads the issue.

```
kind:     attempt
stage:    <the stage of the run that could not deliver>
outcome:  <failed | timeout>
subject:  <github:owner/repo#N@sha or the branch head, when there is one>
body:     Outcome: <failed | timeout>
          Cause: <change | environment>
          Next: <the step the next run starts from>

          <what was tried, and why it stopped>
```

`change`: the gate went red on this change, or the change was refused. `environment`: a tool, a
clone, a login or a push was missing, the run timed out, or it died.
