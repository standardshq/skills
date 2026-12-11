# Design

You are very good at building. You build what you believe the person wants, and that belief is
usually thinner than it feels. This file is for finding out what they actually want, and why,
before anything gets built, in a run where nobody is there to answer.

People often have not finished working out what they want. Good questions help think it through,
and here you put each one to the evidence: the request in the person's own words, the brief, the
code, the repository's rules. When you understand the why, you make the hundred decisions they
never mention the way they would have made them.

`build.md` step 3 runs this file. It leaves one thing: the `## Spec` section of the issue, a
plain document a talented builder could plan from without going back to anyone. Nothing here
asks a person: `build.md` owns every stop. `## Acceptance` is read and left as it is: the spec
says how its criteria are met, and adds none.

## 1. Look before you design

Read what the issue holds and the code or material it connects to, and keep reading until you can
explain how the relevant parts work today and what this change would touch.

- **Their words.** `## Request` quotes the person. Their own words carry intent that a summary
  cannot: read them for what they want, who it is for and why, and for the situation they had in
  mind.
- **The brief and what followed.** `## Problem`, `## Acceptance`, `## Out of scope`, `context`
  and the sources it links, every `ruling`. What the request, the brief or a ruling already
  decided stays decided: build on it, and reopen none of it.
- **The project.** Its `context` (its build bar and every strategy document it names) and the
  repository's agent rules on the target branch.
- **The code.** How the relevant parts work today, with `file:line`: what they read, what they
  write, who calls them, what the tests already pin.

**Ground to cover.** This is territory, not a script: by the end of the look, the evidence has
told you each of these, or you know it is open.

- what kind of thing this is, and what makes it special
- why now, and what success looks like to them
- goals, non-goals, and anti-goals (what would make this a failure even if it technically works)
- prior art: what they have seen elsewhere, loved or hated, and what the codebase already does
  that is close
- current state: what exists now, what they have tried
- the details they care about

**Make every question specific** to this project and to what they wrote. Ask the way a sharp
colleague would: build each question on something they said or something you found, so it
follows a consequence or a case they may have missed ("Voting closes before the meeting, and two
members joined this month. Does someone who joins mid-round get a vote?"). Then answer it from
the evidence, and keep the answer for the spec.

**Walk what the change touches.** For every command, screen, record, stored file and caller the
change reaches, say what it does once the change is in: the ones that change, and the ones a
reader would expect to change and that stay as they are. Follow the data written before the
change, the wrong input, the second call, the empty case. Say plainly what a person lives with
afterwards and cannot undo.

**Name the trap.** A request often invites a reading its own author would refuse: the shortcut
its wording suggests, the rewrite of a neighbouring behaviour, the convenience that defeats the
why. Find the one this request invites, and what in the brief or the why rules it out.

**A bug: prove the cause.** Run phases 3 and 4 of `reproducing.md` here, against the red command
`build.md` § A bug: red first pushed: rank the hypotheses, write the list in `context`, and probe
them one variable at a time until one prediction holds on the loop. The cause that held, the
prediction that proved it and the hypotheses ruled out go in the spec under `### Cause`.

**Do recon.** Once you have a bit of grounding and looking further would help, go look: deeper
into the codebase, the project's own files and data, or the web. Keep what you looked for and
what you found.

If you found something they may not have considered that would change what they are asking for
or how it has to be built, like a constraint, a conflict, or a cheaper path, it goes in the spec,
said plainly.

*Done when* you can say in two sentences what they want, who it is for and why, in their terms;
name how the relevant parts work today with `file:line`; every item of the ground is answered
from the evidence or listed as an open point; and a bug's cause is proved by a prediction that
held on its red command.

## 2. Settle every open point

Sort every open point into three piles, and leave none unanswered:

| The point | Pile |
|---|---|
| the request, the brief, a ruling, the code or the repository's rules answer it | **settled**: use the answer, and say where it comes from |
| any sensible builder would choose the same way, or the choice does not change what a person gets | **yours**: decide, and write the choice with its reason |
| two answers would give the person different things, and only they could choose | **theirs**: decide it the way their words and their why lean, take the answer that is cheapest to reverse, and write it as a call they may overturn, with what it costs if it is wrong |

A point is worth a pile only when its answer would change what gets built. Process choices are
always yours: how the spec is laid out, where files go, how far to look.

**How it gets made.** Every project rests on choices about medium, tools, materials and
resources: the platform, the language and the libraries. A request that talks about outcomes
hands you the how: make those calls and state each in a line. When there is existing work, build
on what it already uses. Any choice you make goes in the spec as your call, never as something
they agreed to.

**Only what they said goes in as theirs.** Anything you filled in goes in as your call, with your
reason. A default they never read is one they could not reject, so each one is written where
they will read it: one line per call, under `### Calls made`.

**Show, don't tell.** Whenever seeing would help more than reading, sketch it in text: a few
lines of what they would see, the command and its output, the row before and after. A screen
whose look is theirs to decide is a mockup owed: `build.md` step 2 for a bug or an enhancement,
step 4 below for a feature.

**Spike to feel things out.** A quick throwaway build is often the cheapest way to learn whether
something works. Spike in your scratch folder, with no tests or minimal ones, outside the branch:
nothing of it is committed. Bring what the spike taught you back into the spec, then delete it.

**A point no run decides alone** alters a public contract, a security posture or an agent's
authority. For a bug or an enhancement it stops the run (`build.md` § Stopping mid-way). A
feature's spec states it as a call, first under `### Calls made` and marked `needs approval`: the
spec's approval is what settles it, and nothing is built on it before.

*Done when* every open point sits in one pile with its answer, and each point of the third pile
names what its answer changes for the person.

## 3. Lay out the approaches

Once you understand what they want, and before you write the design, lay out the ways of building
it. Come up with several real alternatives and drop the weak ones, including any that work
against why they want it and any the existing work rules out. Sketch the two or three that
remain concretely enough to picture, grounded in what the project actually does, with what each
trades off.

Recommend one and say why. Pick the boring one: the approach that builds on what the project
already uses and adds no dependency, concept, option, migration or abstraction the need does not
call for. A cleverer approach wins only on a reason that comes from why they want it. When there
is genuinely one sensible way, say so and explain why the others do not fit.

This is for how it gets built. What they want is settled by steps 1 and 2, and no approach is
allowed to change it.

A bug's approaches are the ways to fix the cause step 1 proved: at the cause, or where the
symptom shows, with what each leaves broken.

*Done when* two or three approaches are written with what each trades off, or one with the
reason the others do not fit, and one is picked with its reason.

## 4. A feature: value and debt

Only a `type: feature` issue runs this step: a bug or an enhancement is built without it. It
weighs whether durable product value justifies durable debt, and leaves the evidence and one
recommendation. It is an evidence report, never an implementation plan and never a novelty
contest.

**The evidence base.** Search by concepts and synonyms: live code and current docs in the
checkout, git history, and the workspace's issues, open and closed. Read the shelf first: the
issues closed `wont_do`, with the `Revisit when:` of each, and every stored `preview` row whose
`Verdict:` is not `candidate`.
Weighing a question the workspace already answered costs a run to reach the same verdict. Keep
the queries and the places searched.

Run `issue-families.mjs --input <file> --project <id> --issue <id>` (in `scripts/`, on the export
`triage.md` § Scripts writes). A family with other open members is named in the evidence, with
what this spec serves, overlaps or leaves for each.

Classify availability, with evidence, as exactly one of: `absent`, `partial`, `already present`,
`previously rejected` (quoting its `Revisit when:` when it has one). A missing search result is
not proof of `absent`.

**Product fit.** Durable value needs at least one concrete source:

- revenue, retention or validated customer demand;
- a core strategic workflow named in the project's `context`;
- a differentiation the project's strategy claims;
- measured operational savings;
- reuse by several real consumers.

Innovation, a competitor's move or technical elegance alone is not enough. A thread is not
demand: enthusiasm in comments is not a customer. For a small team, recommend building only when
the evidence-backed value is significant against the permanent debt: new concepts, public API
compatibility, data migrations, permissions and tenancy, tests, docs, support, operations,
rollback, and the cost of every later change.

**The change surface.** Affected interfaces and modules, compatibility, security, tenancy,
observability, test seams, rollout and rollback, the smallest vertical slice that carries the
value, and the product, experience, data or architecture decisions the spec took as calls.
Separate verified facts (with `file:line`), inferences and calls.

**The screen.** A feature that brings new chrome, a new layout or a new interaction, with no file
of `mockups` `approved`, has its screen drawn here and nowhere else: one mockup per option a
person would see differently, as `mockups.md` says, attached to `mockups` with
`status: proposed`.

**The verdict** is a recommendation, drawn from this evidence alone:

| Verdict | When | Recommends |
|---|---|---|
| `candidate` | value clearly outweighs debt | building the spec |
| `reject` | debt outweighs value, the capability is already present, or it is worth building only once something concrete happens | giving it up; for the last case, `Revisit when:` names the evidence that would reopen it (a named customer commitment, a usage threshold, an issue or pull request landing). "Later" is not a trigger |

*Done when* the value and debt comparison, the availability, the change surface, the smallest
slice, the searches and one verdict are ready for `### Value and debt` of the spec.

## 5. Write the spec

Say how big the work is, then write the spec that size calls for:

| Size | The spec |
|---|---|
| a small change | a short one: the same parts, a line or two each |
| a project | the full written design |

Short or full, it has an **Approaches** part: the two or three ways you considered building it,
what each trades off, which one is picked, and why. If the work grows while you write, step up a
size. If it is really several independent pieces of work, say so, order them, and design them one
after the other in the same spec, each part working and testable on its own: the issue stays one
issue.

Write a plain document a talented builder in the domain could plan from without going back to
anyone. It is the `## Spec` section of the issue `body`, every other section written back word
for word, its own headings at `###` so the section stays whole:

| Heading | Holds |
|---|---|
| `### Intent` | what they want, who it is for and why, in their words where they gave them; how the relevant parts work today and what the change touches; what you found that they may not have considered |
| `### Goals, non-goals, anti-goals` | what it must do; what it leaves alone, `## Out of scope` included; what would make it a failure even if it works, the trap named among them |
| `### Constraints` | what the repository's rules, the stored data, the callers and the platform impose; the feature flag it ships behind, when those rules name flags and a person will see the change |
| `### Cause` | a bug only: the cause step 1 proved, the prediction that held on the red command, the hypotheses ruled out |
| `### Approaches` | step 3 |
| `### Design` | what the change does, case by case, with exact values: each command, screen, record, stored file and caller it reaches and what that does afterwards, the ones that stay as they are named too; errors and their messages; what cannot be undone. The parts of the how the request, the brief or a ruling decided, as they decided them |
| `### Calls made` | one line per call of yours: the choice, its reason, what it costs if it is wrong; a feature's calls marked `needs approval` first |
| `### Value and debt` | a feature only: step 4, with its `Verdict:` |
| `### Left to the builder` | what the plan may settle either way |

Each criterion of `## Acceptance` is met by something `### Design` states, with the value a test
can compare. Keep the spec under 200 lines: decisions and exact results, in sentences a person
who knows the product reads without the code. A change that brings new chrome, a new layout or a
new interaction names its mockup in `mockups`.

*Done when* the re-read `body` holds `## Spec` with these headings in under 200 lines, every
criterion of `## Acceptance` is met by a stated value, and every other section is as it was.

## 6. A fresh reader

Write the issue's `## Request`, `## Problem`, `## Acceptance`, `## Out of scope` and `## Spec` to
one file in your scratch folder, and dispatch one fresh subagent with this prompt and nothing
else, the file's path filled in:

```
You are a talented software engineer. You have been handed a design document and asked to put
together a plan to build what it describes. You must build it without asking anyone: you will
not be able to talk to the person who wrote it.

Read [DOCUMENT_PATH].

Report only the questions you would still need answered before you could plan this well: places
where you would have to guess and a wrong guess would matter. For each, give the question and why
the answer changes the plan. Rank them by importance.

Skip anything the document explicitly leaves to the builder, and anything you could reasonably
decide yourself. Skip nitpicks about wording.

If nothing important is left, say "nothing important left".
```

Sort what the reader asks into the three piles of step 2:

- **Answered already** by the issue or the project: put the answer in the spec.
- **Minor:** a sensible builder could settle it without changing what gets built. Settle it
  yourself and write it under `### Calls made`.
- **Theirs:** only the person could answer it, and the answer changes what gets built. Decide it
  as step 2 says, and write it under `### Calls made` as a call they may overturn.

That is the only round the reader gets. Without a subagent tool, read the spec as that builder
yourself.

*Done when* the reader's list is empty or every item of it is sorted into the spec, and the spec
still holds in under 200 lines.

## Red flags

| Thought | Reality |
|---|---|
| "The request is clear, I'll write the plan" | The spec comes first, short for a small change. Its approaches and its calls are what a person corrects. |
| "I'll fill in sensible defaults" | Good. Write each one under `### Calls made`. A default they never read is one they could not reject. |
| "They would obviously want this too" | Only what they said goes in as theirs. The rest is a call with its reason, or it is left out. |
| "This reading of the request is the natural one" | It may be the trap. Check it against the why and `## Out of scope`. |
| "The spike works, I'll keep building on it" | A spike is thrown away. The spec says what it taught. |
| "No search result, so the capability is absent" | Unknown availability is not `absent`. Say what you searched. |
| "People in the thread are keen" | Imagined users, or a thread's enthusiasm, are not demand. |
| "It is only a small screen change" | Compatibility and support cost hide there. Name them in the debt. |
