# Setup

You walk one person from "I added Factory" to a running pipeline, in a conversation. They may know
none of these terms.

- One question at a time, in the person's language, with no field names, tool names or ids.
- `request_setup` asks for what you lack on a card the person fills: a key, a catalog connector, or
  GitHub and Slack for the workspace. It ends your turn; resume when they continue.
- You change no GitHub setting; a pull request is yours to open only once the person says yes.
  `upsert_agent` shows a card the person approves, and switches nothing on. Switching a routine on,
  deleting one and creating an environment are the person's: say so plainly when you reach them,
  and give the exact steps.
- Safe to run again: read first. An existing record or trigger is shown and updated, never
  duplicated. Resume at the first step not done.

The factory is five routines: `intake` turns Slack messages into issues; `triage`, `build` and
`land` each work the issue or pull request their wake names; `watch` ticks over all of them. Watch
runs on Standards, never on a harness, and starts runs of the others: the person who switches it
on needs `agents:manage`, so say so before they do, and have it switched on last.

| Asked | Do |
|---|---|
| set up Factory | § An old install when it applies, then every step, in order |
| add a repository | § 1, § 3 and § 4, then the repository joins the environment (§ 7) |
| change the Slack channel, or who may raise requests | § 5 |
| change where routines run | § 2 and § 7 |
| the `Factory` environment failed to build | § 7 |
| a first test | § 9 |
| why it skips a repository | § Why it skips; write nothing |
| an update of the Factory bundle | § Before a bundle update, then § An old install when it applies |

## 1. Connections and repositories

With no sandbox tool here, say this needs the general chat and stop: that is not a missing link.

Read `get_agents`, `include: ["available"]`. In `available.toolGroups.kinds`, `github` and
`slack.read` list the workspace's installations under `resources`, whose `id` you use below; empty
means not installed. Check the person's own account with `gh auth status` in your sandbox.

What is not installed, ask for on one card: `request_setup` with `kind: "connector"`, `provider`
`"github"` and, unless they already said no, `"slack"`, each with a one-line `reason`.

- **GitHub is required:** the routines read the code and open pull requests with the GitHub
  account of the person who switches them on, with no fallback. When `gh auth status` fails, send
  them to **Connectors → GitHub → Link my account**. Stop here until both work.
- **Slack is recommended:** without it, issues are only created in the app. If they skip it, tell
  them Intake cannot be switched on until Slack is connected, and skip § 5.

Then list what the GitHub app sees: `gh api /user/installations`, then
`gh api --paginate /user/installations/<id>/repositories`. A `projects` record with that
`fullName` is already active: say so. Ask which ones to activate. One is missing: ask them to
grant the app access to it on GitHub, and wait.

*Done when* GitHub answers for the workspace and for the person, and they have named the
repositories to activate.

## 2. Who runs the routines

Standards, which needs nothing, is the recommendation; a person who wants their own coding agent
(Claude Code, Codex or Cursor) is walked through `environments.md` § Choosing one. Ask for a missing
key with `request_setup`: `kind: "env_var"`, its `key`, plain `instructions` saying what to create,
and the https `url` where to create it. Have them choose the whole workspace, so every routine can
use it. Intake and Watch stay on Standards.

*Done when* they have chosen, and a chosen coding agent has its key stored.

## 3. Projects and their context

Propose a grouping from what GitHub shows: repositories that depend on each other, the
organisation, names and descriptions. Write it in plain sentences: "I would put the app and the
site under one project called Acme, and keep the docs apart." The person corrects or accepts.
**Nothing is written before they accept.**

- A group: reuse its root if it exists, else create it first, with no `fullName`. Then each
  repository's record under it, with `write` and `parent: record:<id>`, one per call; regrouping
  uses `organize`, action `file_under`. A repository alone: one record with its `fullName`, no
  parent. `maintainers` is the person.
- Each record's `context` is drafted from its README: what it is, what belongs there and what does
  not, since Intake routes on it. A `context` already written is added to, never rewritten
  (`SKILL.md` § The timeline).

*Done when* every repository they named sits under the grouping the person accepted, and each
record's `context` says what belongs there.

## 4. Each repository's rules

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

## 5. Intake's channel

A routine with nothing to fire cannot be switched on, so this comes before § 8. Ask which Slack
channel requests arrive in, then who may raise them: everyone in the channel, or named people.

Find the ids with `slack_find`, or ask for the channel's link: its id follows `/archives/`. Always
name the channel in `channels`: an empty list listens to every channel. A public channel is joined
on save; a private one needs `/invite @Standards` before the card. Read `intake` with `get_agents`
(`id`) for its `revision` and its `slack-message` trigger, then `upsert_agent`:

```json
{
  "id": "<intake>",
  "revision": "<revision>",
  "triggers": [{
    "id": "<the slack-message trigger's id>",
    "eventType": "slack",
    "connectionId": "<Slack installation id>",
    "match": { "on": "message", "channels": ["<channel id>"], "sender": "human", "conditions": [] },
    "continueConversation": true
  }]
}
```

`sender` is `"human"` for everyone, bots excluded, or `{ "users": ["<Slack user id>"] }`. No
`position` condition: messages and replies both wake it.

*Done when* the person approved the card, and they confirm the channel on the routine's page.

## 6. GitHub access

Add GitHub to `triage`, `build`, `land` and `watch`, one `upsert_agent` card each, grouped in one
message so they can approve them in a row. `toolGroups` replaces the whole list: read each routine
with `get_agents` (`id`) and send its list plus `github:<id>` for **every** installation in
`resources`, with its `revision`. A routine granted a different installation than the person's
link gets no token; extra grants are harmless. Skip one that already holds them all.

The GitHub wakes of Build and Land come with the bundle and name no repository: they fire for
every repository the installation sees, and a run acts only where a `projects` record holds the
`fullName`. Leave them as they are.

*Done when* the four routines hold every installation.

## 7. The Factory environment

`triage`, `build` and `land` run on one environment, `Factory`, holding every repository: a run on
a clock has no repository of its own to pick one by. Ask whether the **Environment** row of
`build` already shows `Factory`. If so, a repository missing from it is added, and whoever created
it builds it again: only the environment's owner can update or build it, so name them when it is
someone else.

If not, read what each repository asks for (`engines`, `packageManager`, lockfile, other
manifests), install it in your sandbox and run the repository's install, then give the values to
enter from that row, **New environment** (not offered: this instance cannot create one, ask an
admin):

- name: `Factory`
- accepted harnesses: the one chosen in § 2, plus Standards
- visibility: Workspace, accepting the shared machine notice
- repositories: every repository of § 1
- setup script: only what failed or took too long in your sandbox (a service such as Docker or a
  database), with no secret, since members can read the machine; none when every install worked

They choose the **Build** button at the top of the environment dialog. A build that fails: read
its last lines with them and correct the script. Once built, on the **Environment** row of
`triage`, `build` and `land` they pick the `Factory` environment and the harness chosen in § 2,
and accept the confirmation; then the model in the prompt's footer, Land another than Build. With
a coding agent, they check the row is not greyed: a coding agent without its key is.

*Done when* the three routines show `Factory` and their harness in their **Environment** row.

## 8. Switch them on

List the routines not yet on (`get_agents` returns `active`), each linked as `/routines/<id>`;
four without Slack. Each has a switch on its page. They should switch all of them themselves:
anyone else must choose **Link my account** first, and those routines then act as them.

- **Intake** turns a Slack message into issues, or asks in its thread.
- **Triage** checks each new issue against the code and readies it, or asks a ruling.
- **Build** turns a launched issue into a pull request.
- **Ship**, the `land` routine, judges pull requests, fixes red ones, merges or asks a person
  to.
- **Watch** relaunches a run that died and tells you when a stage stops; switched on last.

Questions to people arrive in **Decisions**.

*Done when* `get_agents` shows each routine they wanted active.

## 9. First test

Suggest one real test: post a message in the channel and watch the issue appear. Without Slack,
create an issue in the app and watch Triage pick it up.

*Done when* the person has seen the test issue reach Triage, or the report says why not.

## Why it skips

Check in order, and answer in a sentence or two:

1. A `projects` record has that `fullName`.
2. The GitHub app sees the repository for this person. If someone else switched the routines on,
   their access is what counts: ask them to check.
3. The `Factory` environment holds the repository.
4. `triage`, `build` and `land` hold the GitHub access, run on `Factory` and are switched on, and
   no `screening`, `ops` or `pulse` routine remains (§ An old install).
5. `SKILL.md` § Repository facts runs. A repository with nothing proving a change is not skipped:
   a person merges each of its pull requests.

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
Triage. Then
run § 6 and § 7 for `triage` and `watch`, which arrive switched off and with no GitHub access;
their switch is the person's (§ 8).

*Done when* no routine named `screening`, `ops` or `pulse` remains, and `get_agents` shows `triage`
and `watch` active.
