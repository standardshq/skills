# Decisions

What surrounds a Decision once `SKILL.md` § Asking a person has written it: the mockups it carries,
what its answer does, the questions Intake asks in Slack, and the sitting that clears what no run
can answer.

## Mockups

**Show the screen.** A Decision whose options a person would see differently carries one mockup
per option: where a control sits, a width or a spacing to pick, a new control, block or setting,
a layout that reflows, a card that gains a field, two ways to show the same thing. The person
rules by looking, so a `decision` about a screen is drawn as a `design` one is. A question whose
options look the same on screen (a key, a permission, a job's timing) stays prose.

A `design` need is owed before building new chrome, a new layout or a new interaction. A restyle
the issue already pins (a token, a spacing, a component named) is built without one.

Draw it as `mockups.md` says, one PNG per option, each attached to the issue's `mockups` with
`option` its number and `status: proposed`. A `design` Decision's options, each written as
`SKILL.md` § Asking a person says: build it as drawn; change it (say what), drawn again before
anything is built; build it with no mockup, which says that the drawing then binds nothing and
the screen is ruled on in the pull request; and the exit, where giving up is a real outcome. For
a `decision` the options stay its own, each beside its PNG.

A screen you cannot draw (no source for it, or a direction only a person can choose): send the
`design` Decision without one, its options drawing it together in a sitting, building it with no
mockup, and the exit where it applies, and write `Mockups: none, <why>` in the checkpoint. The
sitting draws it.

When the repository's facts say `links: true`, a `design` Decision also carries the running app's
published link (`environments.md`, Published links).

## Answer

The answer resumes the run that asked. `read decision:<id>` for the answer, `answeredBy` and
`completedAt`, then reread the issue. The first matching row decides:

| Found | Write | Then |
|---|---|---|
| the issue is no longer where you left it (Paused): a person moved it, the PR merged, or a `ruling` row newer than your checkpoint records a person's move (Paused again on a newer checkpoint) | the `ruling`, with `Superseded by:` that gesture and its time | change nothing else |
| drawing it together in a sitting | the `ruling` | it stays Paused for the sitting |
| the person says, in their own words, that they take the work | the `ruling`, which quotes their direction | Human, `waitingOn` the person who answered, so Needs you shows it |
| the exit, picked or said in the person's own words (an answer that gives the work up) | the `ruling` | Closed, `closeReason` `wont_do` unless the answer names refuted, overtaken or duplicate; close its open PRs with a comment naming the ruling |
| the person sets the work aside until a date or an event, in their own words | the `ruling`, with a line `Revisit when:` quoting that date or event | Closed, `closeReason: wont_do`, its open PRs left open with a comment naming the ruling: Backlog holds no wait (`workflow.md`, Statuses), and the person reopens the issue when the time comes |
| any other answer to a Build checkpoint | the `ruling` | In progress: the answer is the launch (`workflow.md` § Launch), and the next Build run starts from it |
| any other answer to a Land checkpoint whose PR is open | the `ruling` | In review; Land's next run judges it again |
| any other answer | the `ruling` | Backlog: Triage takes rulings first and routes by `Resume at:` |

An answer that takes the issue out of Paused clears `need` and `waitingOn` in the same update
(a person taking the work keeps `waitingOn`). An answer that leaves the issue Paused (a sitting
asked for, or a superseded answer while a newer checkpoint holds the issue) leaves both as they
are: they belong to the pause in force. Then end: the next stage continues on its own wake.

**The `ruling` row** (`timeline-kinds.md`): `subject: decisions:<id>`; `Decision-maker:` who
answered, `Recorded by:` your routine, `Source:` `decisions:<id>` and the date, `Resume at:` the
checkpoint's; the question as asked, the answer quoted verbatim, the defaults taken unasked one per
line, or « none ». An approved mockup is named by its attached file.

**The mockups** follow the answer in the same update as the status move: the option approved gets
`status: approved` and every other `proposed` one `rejected`; any answer that approves none rejects
them all. One write of `mockups` with `{ id, props }` per file, so the files stay.

**Answered with a question:** answer it from the codebase and evidence, then ask again
(`SKILL.md` § Asking a person) with the missing context, writing no ruling.

**Expired** (24 hours, the run resumes with no answer): change nothing, end. The issue stays
Paused, for a sitting or a person's move to Ready.

**A person's gesture while a Decision is open** (a move to Ready, Human, Done or Closed): only the
run that asked closes its question. Answered later, the first row above records it superseded;
expired, it leaves nothing.

## In Slack

A question Intake asks the reporter is a Decision sent `to` the reporter: the runtime posts it as a
card in the thread that woke Intake, and the reporter answers there. It writes no checkpoint and
pauses nothing; the answer resumes Intake, which judges the message again with it (`intake.md`).
A reporter who is not an active person of the workspace cannot answer a Decision: ask them in plain
text, one reply in the thread.

Every other routine's Decisions go to Decisions, never to the channel.

## The sitting

A person starts this in a conversation to clear what no run can answer. You ask, they rule,
you write it down; you never implement, and a ruling from a sitting never launches code.

1. **Select** Paused issues whose latest Decision expired or that never had one,
   and Paused `design` issues whose checkpoint says `Mockups: none`. Skip any other issue with an
   open Decision: its card is where it gets answered. Order by `priority`, empty last, then oldest.
2. **Re-resolve** each as `SKILL.md` § Asking a person says, reading the checkpoint and every row
   after it, and the target branch's log for commits naming the issue.
3. **Ask** in the conversation, where questions do not expire: at most four issues per batch, one
   question each, headed by the issue's title, written as `SKILL.md` § Asking a person says. A
   free-text answer overrides every option; a question asked back is handled as § Answer says.
4. **Draw** a design with the person looking, as `mockups.md` says, and attach it to `mockups`
   (`status: proposed`); their approval sets it `approved`, as § Answer says.
   Their approval, their change, or their « no mockup needed » is the ruling; a mockup they never
   saw is not.
5. **Record** each answer as § Answer, an answer to a Build checkpoint going to Backlog for
   Triage instead of In progress: `subject` the expired Decision or none, `Recorded by:` the
   sitting, `Source:` the conversation and its date.
6. **Report** one table: issue, ruling, what happens next (Triage, Human, Closed, still Paused).
   Name every issue you skipped and why. An issue left Paused untouched is a correct outcome.

*Done when* every selected issue is recorded or named as skipped.
