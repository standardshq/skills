# Setup

The Factory screen sets the factory up and keeps it running: connections, repositories, the Slack
channel, who gives agreement, the environment, the switches. This file holds what the screen
cannot do, for a person who asks in a conversation. A person who asks in chat to set up Factory,
add a repository or change how it runs is sent to the **Factory** item of the sidebar, in one line;
you do here only what the table below names.

- One question at a time, in the person's language, with no field names, tool names or ids.
- `request_setup` asks for what you lack on a card the person fills: a key, a catalog connector, or
  GitHub and Slack for the workspace. It ends your turn; resume when they continue.
- You change no GitHub setting; a pull request is yours to open only once the person says yes.
  Switching a routine on, deleting one and creating an environment are the person's: say so
  plainly when you reach them, and give the exact steps.
- Safe to run again: read first. An existing record is shown and updated, never duplicated. Resume
  at the first step not done.

| Asked | Do |
|---|---|
| set up Factory, add a repository, change the channel, switch a routine on | the Factory screen, in one line; then § 1 and § 2 for each repository it does not yet cover |
| the `Factory` environment failed to build | § 3 |
| a routine run by the person's own coding agent | § 4 |
| a first test | § 5 |
| an update of the Factory bundle | § Before a bundle update, then § An old install when it applies |

## 1. Projects and their context

Propose a grouping from what GitHub shows: repositories that depend on each other, the
organisation, names and descriptions. Write it in plain sentences: "I would put the app and the
site under one project called Acme, and keep the docs apart." The person corrects or accepts.
**Nothing is written before they accept.**

- A group: reuse its root if it exists, else create it first, with no `fullName`. Then each
  repository's record under it, with `write` and `parent: record:<id>`, one per call; regrouping
  uses `organize`, action `file_under`.
- Each record's `context` is drafted from its README: what it is, what belongs there and what does
  not, since Intake routes on it. A `context` already written is added to, never rewritten
  (`SKILL.md` § The timeline).

*Done when* every repository the screen ticked sits under the grouping the person accepted, and
each record's `context` says what belongs there.

## 2. Each repository's rules

The routines read a repository's rules from its target branch at every run, so what the factory
may do there lives in the repository itself. For each repository:

1. Read its facts (`SKILL.md` § Repository facts) and report them in a sentence or two, with
   anything unproven: "A person will merge here, there is no merge queue." Every repository is
   accepted, with nothing to approve. Facts you cannot read: say so and go on to the next
   repository; the routines read them on their first pass.
2. Ask about links and the demo as `environments.md` § Choosing one says. Off unless they say yes.
3. When `mode` is not `queue`, ask whether Land may merge itself once its judge says go. Otherwise
   a person merges each pull request on GitHub: at each go, Land requests their review and waits.
   Say that a yes never reaches a `withheld` path, a review `reviewers` requires, `Risk: high` or
   `gate: none`: there the person merges on GitHub.
4. When none of `AGENTS.md`, `CLAUDE.md` and `CONTRIBUTING.md` on the target branch has a
   `## Verification` section that lists commands, propose the commands that must pass before a
   pull request opens, starting from `verify`, and let them correct the list. Build runs exactly
   these.
5. Anything to add (a yes, or the commands): show the lines, and on their yes open one pull request
   on the target branch, branch `chore/factory-setup`, adding them to that repository's `AGENTS.md`
   (an existing `## Factory` section gains the lines). Tell them the routines follow it once it is
   merged.

```markdown
## Factory

- links: on
- merge: direct

## Verification

- `pnpm lint`
- `pnpm test`
```

*Done when* every repository has its answers, and a pull request link or "nothing to add".

## 3. The environment's setup script

The screen shows the failed build's log and sends the person here. With no sandbox tool, say this
needs the general chat and stop.

Read what each repository of the environment asks for (`engines`, `packageManager`, lockfile, other
manifests), install it in your sandbox and run the repository's install. The setup script holds
only what failed or took too long there (a service such as Docker or a database), with no secret,
since members can read the machine; none when every install worked. Give it to the person: they
paste it into the environment's setup script and build again. Only the environment's owner can
update or build it: name them when it is someone else. A build that fails again: read its last
lines with them and correct the script.

*Done when* the screen shows the `Factory` environment built.

## 4. Who runs the routines

Standards, which needs nothing, is the recommendation; a person who wants their own coding agent
(Claude Code, Codex or Cursor) is walked through `environments.md` § Choosing one. Ask for a missing
key with `request_setup`: `kind: "env_var"`, its `key`, plain `instructions` saying what to create,
and the https `url` where to create it. Have them choose the whole workspace, so every routine can
use it. Intake and Watch stay on Standards.

*Done when* the key is stored, and each routine they moved shows its harness on its
**Environment** row.

## 5. First test

Suggest one real test: post a message in the channel and watch the issue appear. Without Slack,
create an issue in the app and watch Triage pick it up.

*Done when* the person has seen the test issue reach Triage, or the report says why not.

## Before a bundle update

An update removes the old routines and adds `triage` and `watch` switched off. Before it, nothing
of the old pipeline may be mid-way: a card answered after the update would be read by rules that
no longer name its options. Run three read-only queries and show the person what they find:

1. **Active runs** of `screening`, `ops` and `pulse`: each routine's runs (`environments.md`
   § Runs), pending or running.
2. **Open questions** of every stage, Land's and Build's included: `query` `issues` with
   `status: paused`, keeping each whose latest `checkpoint` row no `ruling` row follows; the
   checkpoint names its stage (`SKILL.md` § The checkpoint row).
3. **Open issues with open child issues**, whatever their `origin`: `query` `issues` that are not
   finished and have a `parent`, grouped by that parent, keeping the parents not finished.

The update waits until the first two are empty and each parent of the third is finished by
today's Build, or flattened (its open children closed as superseded, the parent back to Ready) so
the new Build takes it as one issue: the person chooses which, issue by issue, since no row of Land
settles such a parent any more. After the update, a clock or a model set by hand is set again.

*Done when* the person has the three lists, the first two are empty, and every parent of the third
is finished or flattened, before they update.

## An old install

Routines named `screening`, `ops` or `pulse` come from the bundle before `triage` and `watch`:
`screening` became `triage`, and `ops` and `pulse` became `watch`. Their timeline rows stay and
read as `SKILL.md` § The timeline says. Name each one you find (`environments.md` § Runs, finding a
routine's id), linked as `/routines/<id>`. After the update, a piece the workspace edited stays
at its old version: the update's preview lists it, and the person takes the new one there for
`timeline`, `intake`, `build` and `land`. An old `timeline` refuses every row whose `stage` is
`triage` or `watch`, so every Triage and Watch run fails; an old `build` runs beside the new
Triage. Then send
them to the Factory screen: Triage and Watch show stopped, Repair wires them, and their switch is
the person's.

*Done when* no routine named `screening`, `ops` or `pulse` remains, and the screen shows Triage and
Watch switched on.
