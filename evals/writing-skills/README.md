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
| `guides/` | the frozen guides compared: `baseline` (first version), `v1`, `v2` (tuned), `mattpocock` (the original, a control) |
| `checks.mjs` | 18 house-style checks a regex or a count settles |
| `rubric.json` | 15 house-style rules the judge answers yes, no or na to |
| `prompts.mjs` | what the writer and the judge read, and the score |
| `agents.mjs` | prepares the folders the agents read, and scores what they wrote |
| `pass.workflow.js` | the Claude Code workflow that runs one pass: one writer and one judge per case |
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
from a raw draft.

## Reading a result

One repetition per case: the same pass replayed moves by about 0.04 per case, so an edit
counts only when its gain over the previous guide is several times the standard error. The
judge is unstable on `no_restating`. The rubric grades this repository's house style: a
guide that does not teach it scores low on style whatever the quality of its advice.
