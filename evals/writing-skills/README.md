# The writing-skills bench

Measures whether an edit to `skills/writing-skills` makes the skills it produces better.
A writer agent reads a guide and one case and writes a skill; a judge agent grades it.
Design and results: `docs/superpowers/specs/2026-12-02-writing-skills-bench-design.md` in
the Standards repository.

## What is here

| File | Holds |
|---|---|
| `cases/synthetic.json` | 18 briefs from invented people, with the facts a skill has to keep and the names it has to drop |
| `cases/real/` | real workspace skills to transpose: git-ignored, never published |
| `guides/` | the frozen guides compared: `baseline` (first version), `v1`, `v2` (tuned on the text score), `v3` (marks carry a value, one missing value sets one item aside), `mattpocock` (the original, a control) |
| `checks.mjs` | 18 house-style checks a regex or a count settles |
| `rubric.json` | 15 house-style rules the judge answers yes, no or na to |
| `prompts.mjs` | what the writer and the judge read, and the score |
| `agents.mjs` | prepares the folders the agents read, and scores what they wrote |
| `pass.workflow.js` | the Claude Code workflow that runs one pass: one writer and one judge per case |
| `use.workflow.js` | the workflow of the in-use check: an agent runs each written skill on a scenario, a judge grades its account |
| `report.py` | scores of a pass by split, and what fails on the training cases |

A case's score is the mean of three parts: mechanical checks, house style, and fidelity
(the share of kept facts the skill still states).

## One pass

```bash
node agents.mjs prep runs/agents/<variant> <variant>
```

Then run `pass.workflow.js` with `root` set to that folder, the case ids, `write: true`,
`writerModel: "haiku"` and `judgeModel: "sonnet"`, and score:

```bash
node agents.mjs score runs/agents/<variant>
```

`node agents.mjs proof <dir> <SKILL.md>...` grades existing skills as they are, with the
same workflow and `write: false`: the check that the rubric still tells a Factory skill
from a raw draft. A target `a.md+b.md` is one case of two files: `a.md` as `SKILL.md`, `b.md`
beside it under its own name, with the id `<folder of a>-<name of b>`
(`../factory-build/factory/SKILL.md+../factory-build/factory/intake.md` gives `factory-intake`).

## House style, compared

Whether a skill that replaces others still writes in the house style. Grade each side with
`proof`, one folder per repetition (`r1`, `r2`, `r3`) under a root, the workflow with
`write: false`, then `node agents.mjs score <root>/r<n> <n>`, which writes `n` on each row of
`results.jsonl`. Then:

```bash
node agents.mjs compare <candidateRoot> <replacedRoot>
```

It takes the mean `grade.score` of each repetition folder, prints both means and `se` (the
standard error of their difference, from each side's sample variance), and exits 1 unless the
candidate's mean is no lower than the replaced mean minus `se`. A side measured once has no
variance: it counts as 0, so the margin comes from the other side alone. A root with no `r*`
folder, a repetition with no row or a row with no numeric score fails with a message rather
than counting as zero, and so does a repetition that does not hold the same case ids as the
first. On an answer of several files the body checks run on each file (a failure is keyed
`<check>@<file>`) and the mechanical score is over every check run.

## Reading a result

One repetition per case: the same pass replayed moves by about 0.04 per case, so an edit
counts only when its gain over the previous guide is several times the standard error. The
judge is unstable on `no_restating`. The rubric grades this repository's house style: a
guide that does not teach it scores low on style whatever the quality of its advice.

## In use

The text score says whether a skill is written in the house style and keeps its facts. It
does not say whether an agent that follows the skill does the job: across 36 skills the two
did not move together. The in-use check measures that. A scenario is a request, a world
with traps, and six or seven outcomes a correct run shows; scenarios are written without
seeing any skill.

```bash
node agents.mjs use-prep runs/agents/use runs/agents/use/scenarios.json <variant>...
```

Then run `use.workflow.js` on that folder, save its `verdicts` as `verdicts.json` there, and
`node agents.mjs use-score runs/agents/use <variant>...`.

One run per skill is noisy: a single skill can move by 0.7 between two runs, and twelve
cases give a standard error near 0.1. Read a difference between two guides only when it
holds over several runs. The scenarios of the real cases are not published; the published
bench has no in-use scenarios yet.
