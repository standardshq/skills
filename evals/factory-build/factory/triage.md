# Triage

An issue is a photograph. A pull request it calls open, a `file:line` it quotes, a gap it says
nobody closed: all true when written, all claims now. A stale issue costs a Build run, and it
costs it before anyone can tell: the claim reads as well as the day it was filed.

Triage routes the report and resolves those claims **by command, not by reading**. Reading is a
perceptual task done under the pull of a plausible claim; a lookup is not. Every triage ends in one
verdict: **close**, **checkpoint** or **ready**, and only `ready` work can be launched.

Take the issue as § Which issue and § The fence say. An issue whose `type` is empty or
contradicted by a ruling goes through § Type first, then § 1 to § 6 in the same run.

## Type first

Triage routes the report; it does not diagnose it or design the fix.

### Evidence boundary

Classify from the issue alone: `title`, `body`, `context`, `origin`, who filed it and when. The
checkout, the code, tests, docs and linked PR diffs stay closed until `type` is set: a plausible
cause invented here is carried by every stage after it.

A cause or fix the reporter or a maintainer proposes is a **hypothesis**, never classification
evidence. Keep it for the brief: § 6 writes it into `## Problem` as "Reported cause (hypothesis)".

### Choose exactly one type

| `type` | Test |
|---|---|
| `bug` | intended, existing behaviour is broken |
| `enhancement` | an existing capability is improved |
| `feature` | a new capability, workflow or product surface |
| `chore` | maintenance with no behaviour change: a dependency, a rename, a cleanup |

Classify the requested outcome, not the suggested implementation: "rebuild the cache" or "add a
repair screen" leaves one report one type. Set `type`, replacing any earlier value. A `ruling`
that names the type wins over your reading.

### Route or stop

**Route** when the text names one outcome and enough expected-versus-actual behaviour to pick a
type: set `type` and go on to § 1 in the same run.

**Stop for a person** (`SKILL.md` § Asking a person, `need: decision`) when the issue holds several
independent outcomes, needs a product ruling to pick a type, or is too vague to route without
inventing behaviour. The question is the one that settles it, asked of the issue's author when
they are an active person of the workspace, else the project's first active maintainer; every
other Triage card goes to the recipient `SKILL.md` § Sending names by default. Several outcomes:
offer the split into one issue each as the recommendation. `Resume at: triage`.

*Done when* `type` holds one value, or the issue is stopped as `SKILL.md` § Sending's *Done when*
says.

### What you write

Open the prose of this run's `screening` row (or, when you stop, the checkpoint's `Evidence:`)
with:

```
Type: <the type set, or none>
Rationale: <the sentences of the issue that decide it>
Missing information: <a bounded list, or none>
Hypothesis: <the reporter's proposed cause or fix, or none>
```

**Red flags:** opening code because it seems faster than asking; writing a likely cause as a fact;
picking enhancement and feature "to keep options open"; turning missing evidence into an
implementation guess. Each means: discard the conclusion and triage again from the issue's text.

## Scripts

In `scripts/` of the `factory` folder (`environments.md` says where the skills folder is on your
machine). They never call the workspace (the sandbox holds no workspace key): they read an export
of issues you write with your own record tools, and git in a repository checkout. Never
hand-assemble what a script prints.

| Script | Prints | Exit |
|---|---|---|
| `issue-freshness.mjs <issue-id> --input <file> --checkout <dir> --branch <targetBranch>` | every `issues:<id>`, `#N`, `owner/repo#N` and path the issue cites, resolved on the branch: `STALE`, `MISSING`, `UNDATED`, `SHORT` or `ok` | 0 all hold; 1 a claim no longer holds; 2 usage or input error, or the export lacks `projects` |
| `issue-duplicates.mjs --input <file> --project <id> [--issue <id>]` | candidate duplicate pairs: open issues each pair once, or one issue against every other, closed ones included | 0 printed; 1 usage or input error; 2 the export lacks `projects` |
| `saga-scan.mjs --checkout <dir> --branch <targetBranch>` | files corrected by three or more fixes (sagas), names three or more fixes had to add across modules (bindings) | 0 printed; 1 git failed |
| `issue-families.mjs --input <file> --project <id> [--issue <id>]` | families of open issues that may ship under one plan | 0 printed; 1 usage or input error; 2 the export lacks `projects` |

A usage or input error is not a finding: fix the call or the export and run it again.

**The export** (`--input`): one JSON file per run, in your scratch directory, holding every issue
filed on the project record or any record under it, every status, with the `projects` records of
that tree, so a root covers its repositories.

```json
{
  "projects": [{ "id": "<id>", "parent": "record:<id>" }],
  "data": [
  {
    "id": "<record id>",
    "createdAt": "<iso>",
    "closedAt": "<iso, done issues the triaged issue cites>",
    "values": {
      "title": "…", "status": "…", "closeReason": "…", "type": "…", "githubNumber": 123,
      "project": "<id>", "parent": "record:<id>", "blockedBy": ["<id>"],
      "blocks": ["<id>"], "body": "…", "context": "…"
    }
  }
  ]
}
```

1. Query the `issues` object for the issues filed on the project record or any record under it,
   with your record tools, all statuses, every page.
2. Write each record as above; `body` and `context` as text (markdown), relations as ids.
3. For each `done` or `closed` issue the triaged issue cites (`issues:<id>`, or `#N` matching an
   imported issue's `githubNumber`), read its activity and set `closedAt` to the time of its move
   to that status. A cited finished issue without it prints `UNDATED`: date it, then run again.

**The checkout:** per repository the issue's work lives in, read its facts (`SKILL.md`
§ Repository facts), which leaves the checkout on `targetBranch`, then `git -C <dir> rev-parse
origin/<targetBranch>` for the sha your `screening` row names. An issue on a repository record
lives in that repository. An issue on a root project lives in the repositories its `context` paths
name; without paths, `gh search code "<the wording or name the issue cites>" --repo <fullName>` on
each repository under the root names them, and with no hit you clone them all. Code found in
another project's repository goes in your `screening` row; the issue keeps its `project`.

## Which issue

Triage works the issue of its wake (`SKILL.md` § One wake, one piece of work). A burst of issues
created together wakes it once, and a clock wake names none: it then takes them in this order,
inside each tier by `priority` then age:

1. **Rulings and releases:** a `backlog` issue with a `ruling` row newer than its latest
   `screening` row; a `ready` issue whose latest move to `ready` was a person's and is newer than
   its latest `screening` row.
2. **Never triaged:** a `backlog` issue with no `screening` row.
3. **Refresh:** a `backlog` issue whose latest `screening` row is older than 7 days.

A run Watch launches with the context « weekly sweep » runs § Weekly sweep and nothing else; one
it launches on a named issue (a person's release, a refresh due) triages that issue.

Every issue left Ready carries a `priority`: the pipe is ordered by it.

## The fence

| The issue | Do |
|---|---|
| `mine`, `done`, `closed`, `paused`, `in_progress`, `in_review` | not in the pipe; a ruling on a `mine`, `done` or `closed` issue is history: leave it |
| it has open child issues | a refusal, `Rule: umbrella` (`SKILL.md` § Refusals) |

Triage closes on repository evidence alone. These stay open whatever the scripts print, because
their evidence lives outside the repository: an issue with a `ruling`; one a person edited after
it was filed (activity); one whose only defect is age. For them, stop for a person
(`need: decision`) with a card asking whether to close it. It has two outcomes, so rule 2 of
`SKILL.md` § The card words their labels: the table's yes (close it, recommended when the evidence
says so) and no (keep it open: it is prepared for work again with what the person says is still
missing, then worked on as any open issue is, and the description says so in those terms,
naming no queue and no pass); the yes's description is the
consequence rule 4's text states (the issue is closed, and so are its open pull requests), in the
recipient's language, without that text's label.

## Release and rulings

**A person's move to Ready** is the ruling "proceed as last scoped":

1. Write a `ruling` row, no `subject`: `Decision-maker:` who moved it, `Recorded by:` Triage,
   `Source:` the move and its time from the activity, `Resume at: triage`, and the scope taken as
   approved (the latest brief or ruling that named one).
2. Clear `need` and `waitingOn`; its open Decision stays (`decisions.md` § Answer, a person's
   gesture while a Decision is open).
3. Triage it in this run (§ 1 to § 5), naming the ruling in `Ruling consumed:`. The release is the
   approval of that scope. A released issue leaves triage only three ways: it stays `ready` (with
   its brief, § 6), it launches (§ Launch), or, when the evidence contradicts it (delivered,
   refuted, overtaken, a duplicate, a symptom), a `decision` checkpoint sent as a new Decision
   (`SKILL.md` § Sending) takes it to Paused, the exit among the options. Triage never closes a
   released issue itself.

**A `ruling` row** routes by its `Resume at:`: `triage` runs here, and so does a stored `preview`
or `design`, since Build now designs; `build` is triaged, then reached through Ready or a launch
(§ Launch); `land` is not Triage's (`decisions.md` § Answer returns those issues to In review).
Any other target is a refusal (`SKILL.md` § Refusals), `Rule: unroutable_ruling`. A ruling marked
`Superseded by:` is history.

## 1. Resolve what the issue asserts

Run `issue-freshness.mjs` against each repository the issue's work lives in.

*Done when* every `STALE`, `MISSING` and `SHORT` line is read against the issue's own text and you
can say which sentence of the issue it breaks. A stale reference is not fatal by itself: an issue
may cite a merged pull request as its evidence. The question is always *what did the issue build on
this*.

## 2. Duplicates

Run `issue-duplicates.mjs --project <id> --issue <id>`. Read both issues of every pair; rule
**same** (one change closes both) or **distinct**. Never rule on titles alone.

For a same pair, keep the **richer** issue: further along (in progress before ready before
backlog), then the one with rulings or evidence, then the one people edited, then the older. A
fenced issue is always the kept one. Append to the kept issue's `context` what only the other
carried, with `issues:<id>`. Close the other only when it is the one you are triaging, with the
kept issue in its `links` (`kind: duplicates`); the kept one gets the inverse on its own.

*Done when* every printed pair is ruled same or distinct in your notes, and each same pair's kept
issue holds in its `context` what only the other carried.

## 3. Families

Run `saga-scan.mjs` on the repository. If the file the fix lives in tops the saga list, or the fix
would add a call the binding list names, the issue is a symptom: the next compensation, not the
fix. Name the family: the change that ends it is the boundary, or the one canonical name every
caller must use.

*Done when* you can say whether the fix's file is on the saga list and whether the fix adds a call
the binding list names, and a symptom's family is named.

## 4. Size

Estimate the size the change will land at, from the files the issue cites and the triggers:
concurrency, shared state, external input, a public contract, a migration, a permission or tenancy
rule, more than one repository. Size is how much must be settled before the code, so a vague
request counts as much as a long one. § Launch reads it against `autoLaunchSize`.

| Size | Bound |
|---|---|
| `small` | about 50 changed source lines excluding documentation, tests, generated output, blank lines and comments, no withheld path, no trigger, nothing vague |
| `standard` | one reviewable change, no trigger |
| `full` | several days of work, a request that leaves open what the person wants, or any trigger |

A `full` issue stays one issue for every person and every stage.

*Done when* one size and the line that drove it are ready for the `screening` row.

## 5. Verdict

Write the `screening` row first (`subject: github:owner/repo@<sha>` of the repository the work
lives in, every other repository read listed with its sha in `body`), then act. Its `Scripts:`
line quotes the exit code § 1 to § 3 each got on this issue, as
`Scripts: freshness <n>, duplicates <n>, saga-scan <n>`, one line per repository read: a verdict
rests on what the scripts printed, and the exits prove they ran. A script that did not run, or
that exited on its error code (§ Scripts), leaves no verdict and no `screening` row: a refusal
(`SKILL.md` § Refusals), `Rule: environment_broken`, naming the script and its output.

| Verdict | When | Then |
|---|---|---|
| `close`, `closeReason: overtaken` | the gap is closed on the target branch, by a change merged after the issue was filed (a merged pull request naming the issue counts) | `closed`. The body names that pull request or commit |
| `close`, `closeReason: refuted` | the claim is false against the code as it stands, or the proposed fix is wrong or unsafe and what remains is a different issue | `closed`. File the residual as a new issue when it is real, in `links` with `kind: follows-up` |
| `close`, `closeReason: duplicate` | § 2 kept the other issue | `closed`. The body names the kept issue, `issues:<id>` |
| `checkpoint` | a symptom (§ 3) | `decision`: fix the family first (recommended), patch this one, or the exit |
| `checkpoint` | the right fix changes a public contract, a security posture or an agent's authority; or the route needs a fact or an artifact only a person has | `decision`: the one question that forks the work |
| `ready` | every claim resolves and no family owns it | § 6, then § Launch, else `ready`. A feature reaches `ready` with its brief and waits for a person |

**A blocker nobody routed:** before leaving an issue `ready`, read the status of each `blockedBy`
issue. One in Backlog holds the issue on work nobody decided to do: write a `signal` on the issue,
`Rule: blocked_by_backlog`, naming that blocker and its owner (its `assignee`, else « nobody »),
and name both in your report. Such an issue waits in Ready and takes neither launch of § Launch.

A checkpoint stops for a person as `SKILL.md` § Asking a person says, `Resume at: triage`, and
ends on § Sending's *Done when*.

**Closing is the point:** a stale, overtaken or symptomatic issue closed here costs minutes
instead of a Build run. The body of a `close` row states the command that produced the finding and
quotes the line of the issue that no longer holds, so the next reader re-runs it rather than
re-litigates it.

*Done when* the `screening` row reads back with its `Verdict:`, its three exits under `Scripts:`
and its `Size:`, and the issue shows the status that verdict names: `closed` with its
`closeReason`, Paused under its `checkpoint` row, or ready-routed to § 6. No verdict leaves the
issue in Backlog (`workflow.md`, Statuses).

## 6. The agent brief

Build works from the brief; the request and discussion are context. Write it into `body`, one
section at a time, each other section written back word for word:

| Section | Holds |
|---|---|
| `## Problem` | current behaviour and desired behaviour, edge and error cases included; "Reported cause (hypothesis)" when § Type first kept one |
| `## Acceptance` | criteria a test or a command proves, each one on its own: `toBe`-exact, never "works correctly". Triage is its writer, and this is the one place it is written: every criterion already there is kept, one no test or command can prove is made exact, missing ones are added, none is dropped |
| `## Out of scope` | the adjacent changes Build leaves alone |

Write it to stay true while the code moves: interfaces and behaviour, never paths or line numbers;
what the system does, never how to edit it. A ruling outranks the sections it contradicts. Build
writes the interfaces and the plan.

*Done when* the re-read `body` holds the three sections, every `## Acceptance` criterion provable
by a named test or command, and every other section as it was.

## Launch

Triage moves a `ready`-routed issue to `in_progress` in exactly two cases. Every other issue
waits in Ready for a person.

| Case | Who granted it | Condition Triage checks |
|---|---|---|
| Small and safe | the project's `autoLaunch`, last set by a maintainer of the project (read from the record's history) | requested or released by a maintainer; `type` bug or enhancement; size within `autoLaunchSize` (`small`, or `small` and `standard` for `standard`); no withheld path; no migration; no new chrome, layout or interaction; no open blocker |
| Approved and launched | a maintainer's answer to a Decision that, in their own words, approves the work and asks for it to start | the `ruling` row names `decisions:<id>`, that Decision was answered so by a maintainer of the project, and the scope is unchanged since |

A maintainer is a person in the project's `maintainers`, walking up to the root. Check each
person, never assume one:

- **requested or released by a maintainer:** the person the issue's `## Request` quotes (Intake
  writes the issue, the requester asked for it), else its `createdBy`, or the actor of its latest
  move to `ready`;
- **the grant:** the last writer of `autoLaunch` in the project record's history;
- **the answer:** the person who answered the Decision the `ruling` names, in words that approve
  the work and ask for it to start; scope unchanged means no newer `ruling` or person's edit of
  `body`.

Size tiers are § 4's; withheld paths are the repository's `withheld` globs. A ruling from a
sitting never launches code.

To launch: the § 5 `screening` row, the run's only one for the issue, carries `Launch:` the case
and its grant (`autoLaunch` set by whom and when, or `decisions:<id>` answered by whom); then
`status: in_progress`.

*Done when* the re-read issue is `in_progress` under a `screening` row carrying `Launch:`, or is
`ready` with a `priority` and no `Launch:` line, because no case held.

## Weekly sweep

Judge the whole open backlog of each project against itself and today's branch. Every finding
comes from a script; read only to rule on what a script printed. The fence applies unchanged, and
the sweep sends no Decision.

1. **Duplicates:** `issue-duplicates.mjs --project <id>`. Rule every pair as in § 2. Close the
   poorer one when it is `backlog` and outside the fence, with its `screening` row; otherwise
   append the pair to both issues' `context`, so their next triage rules on it.
2. **Families:** `issue-families.mjs --project <id>`. For an unshaped family of two or more open
   members, append the family to each member's `context`: one plan may ship them.

*Done when* every printed pair is closed or written in both issues' `context`, and every printed
family is written in each member's `context`.

## Report

One line per issue: verdict, the evidence (the script line, the pull request, the kept issue), the
Decision sent or the launch case. For the sweep, one table (issue, finding, evidence).

## Red flags

- closing on a claim you read rather than a line a script printed;
- a verdict whose `Scripts:` line lacks one of the three exits;
- an issue left in Backlog under this run's `screening` row, to wait for a date or a person;
- `overtaken` without naming the change that overtook it;
- `ready` on an issue whose target file tops the saga list;
- a launch with a grant, a creator or an answer you did not check against `maintainers`;
- a brief naming paths or line numbers, or acceptance no test can prove;
- growing this file with a rule a script could compute instead.
