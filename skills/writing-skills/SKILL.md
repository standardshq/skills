---
name: writing-skills
description: Use when writing a skill, revising one, or turning a rough draft or a team's procedure into a skill. Shapes it to one task, a description that triggers, numbered steps that each end on a checkable state, one home per rule, and detail in sibling files.
---

# Writing skills

A skill is read by an agent in the middle of a task, beside everything else it already holds.
What it reads first it does, what it reads twice it weighs twice, and what it is told to avoid
it keeps in mind. Writing a skill is deciding what the agent reads, when, and in what order.

The writing is covered here. `catalog.md` holds what a skill needs on top of it to ship in
the Standards catalog: read it when the skill is meant for `standardshq/skills`.

Three words are used throughout:

- A **pointer** is a line the agent always holds that names material it does not hold and says
  when to fetch it. A description is a pointer; so is "Read `x` first".
- A **step** is an action every run performs, in order. **Reference** is what a run consults
  while doing a step.
- A rule's **home** is the one place it is written. Everywhere else points at it.

## 1. Find the one task

Write one sentence: what a person asks for, and what the run leaves behind that they can see.
A sentence that needs two verbs describes two skills: write them apart. Then read the name and
description of every skill beside this one, and the body of each whose subject touches it.

*Done when* the sentence holds one request and one result, and you can name each neighbouring
skill and what it already owns.

## 2. Write the description

The description is the skill's pointer: it sits in the agent's context on every turn, so each
word is paid for every time, and its wording decides whether the skill is reached at all.

- Open with `Use when` and the situations that call for the skill, one per distinct situation:
  two phrasings of the same situation are one trigger written twice.
- Then say what a run produces, in third-person verbs: "Files one issue per request".
- Keep it to one line. Only its first 160 characters are shown everywhere: the situations go
  there.
- Leave out what the body already says about the skill, and every word about manner.

*Done when* each trigger names a situation none of the others covers, and a reader who sees
only the first 160 characters knows when to reach the skill.

## 3. Give each piece its place

List what the skill has to say, then place each piece on the first row that matches:

| The piece | Where it goes |
|---|---|
| the agent does it anyway, or finds it in one lookup | nowhere: it costs attention and changes nothing |
| another skill already owns it | a pointer to its home: `that-skill` § Its section |
| a program can compute it | `scripts/`, cited with its command, what it prints and its exit codes |
| only some runs need it, or it is long (a grid, a template, a worked example) | a sibling file, with one line in the body saying when to read it and what it holds |
| every run consults it during a step | a reference section in the body, with its caveats under the same heading |
| every run does it, in order | a numbered step in the body |

A body that carries what only some runs need buries its steps: the agent then attends to
them or not by chance.

*Done when* every piece sits on one row, and the body holds only what every run reads.

## 4. Write the body

**The opening.** Two or three paragraphs before the first heading: what the skill is, stated
as a claim about the work; where its remit stops; and the skill or file to read first.

**The steps.** Each step is a heading with its number, then instructions in the imperative.

- A rule carries its reason or its cost in the same sentence, after a colon: the agent
  applies a rule it understands to the cases the text did not foresee.
- Cases are a table, the condition in the first column and the action in the last, read as
  "the first row that matches".
- Text the agent writes word for word is a template with `<placeholders>`.
- One word per notion, the same from the first line to the last, and the one the product
  already uses. Prefer a word the model already knows over a coined one, and repeat the word,
  never its definition.
- Say what to do. A banned behaviour named in the text becomes more present, so every
  prohibition in a draft or a source is rewritten as the action that replaces it, with its
  reason: "Do not keep a personal email" becomes "Keep work addresses only: a personal
  address belongs to the person, not to the company". No sentence opens with "Do not". A
  real limit stays a plain statement with `only`, `no`, `never` or a number with its unit,
  and names who owns the thing: "you change no setting; switching a routine on is the
  person's".

**The end of a step.** A step closes on a line that opens with `*Done when*` and names a
state a command or a re-read shows. A vague end lets the agent leave early; an end that
demands every item ("every changed file accounted for") is what makes it dig.

*Done when* every step closes on such a line, and no heading is generic (`Overview`,
`Instructions`, `Examples`).

## 5. Prune

Read the draft one sentence at a time and remove the whole sentence when it:

- repeats, even in other words, what another sentence or another skill says;
- tells the agent what it does by default;
- describes a past incident, a date, a version or a price;
- addresses a person reading the file instead of the agent running it.

Pruning removes sentences, never a rule. When the skill is rewritten from a draft or from
another skill, list the rules of the source that protect data, money or a person's say, and
find each one in the result, stated once or pointed at.

*Done when* every sentence left changes what the agent does and has one home, and every
protecting rule of the source is still there.

## House style

- Frontmatter holds `name` then `description`, nothing else. The name is the folder's, in
  lowercase letters, digits and hyphens: an action on a thing, in the words of the trade
  (`chasing-invoices`).
- One H1, the name in sentence case. Headings stop at H3, in sentence case, eight words at
  most, with no end punctuation.
- Instructions are imperative or say "you"; facts about the system are in the present
  tense, third person. Obligation is a plain statement: "the report is one line".
- Plain typography: commas, colons and full stops; straight quotes; full words ("for
  example", "do not"); lowercase emphasis. Bold marks a term where it is defined or a label
  that opens a paragraph.
- Field names, values, file names and commands are in backticks. Another skill is cited by
  its backticked name and `§` with the section, a sibling file by its file name.
- Prose is wrapped at 100 columns.
