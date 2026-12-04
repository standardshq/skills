# The factory-build bench

Measures whether the factory's autonomous Build routine writes as good a spec and plan as an
interactive design session. The reference arm runs superpowers' brainstorming then
writing-plans, answered by a simulated human; the candidate arm runs Build from
`skills/factory` on the same issue, asking that same human only what it needs and one Decision
on a feature. A pairwise judge compares the two specs and plans; a fact judge counts what each
spec keeps. Design: `docs/superpowers/specs/2026-12-03-factory-simplification-design.md` in
the Standards repository, § The bench.

## What is here

| File | Holds |
|---|---|
| `cases/synthetic.json` | 2 features on the fixture, one approved and one refused at the Decision: the published smoke run and the gate |
| `cases/real/` | real issues pinned to a commit of their repository: git-ignored, never published |
| `fixtures/acme-notes/` | a small dependency-free notes package the synthetic cases run on |
| `reference/` | superpowers 7.0.2's `brainstorming`, its builder check and `writing-plans`, unchanged, with their licence |
| `control/build.md` | Build's eight steps and nothing else: the candidate's harness without its design and plan guides |
| `bench.mjs` | the scoring functions, and the CLI that prepares runs and scores what they wrote |
| `arm.workflow.js` | the Claude Code workflow that runs one arm: worker turns per run, a simulated human answering from the card |
| `judge.workflow.js` | the workflow that judges: one pairwise judge per pair, one fact judge per run |

The arms: `reference`, `candidate` (`--skill`, `../../skills/factory` by default), `control`
(the eight steps alone, which the reference must beat for the bench to discriminate) and
`mutant` (the candidate with the Decision paragraph of `build.md` cut out, which the gate must
catch).

A case's card (the person's need, non-goals, anti-goals, traps, facts, answers and Decision)
goes to `<dir>/_cards/`, outside every run folder: only the simulated human and the judges
read it.

## One pass

```bash
node bench.mjs prep runs/<pass> reference --reps 3
node bench.mjs prep runs/<pass> candidate --reps 3
```

Each `prep` prints the workflow's arguments. Run `arm.workflow.js` once per arm with them, plus
`workerModel: "opus"`, `humanModel: "sonnet"` and `maxTurns: 12`. Then:

```bash
node bench.mjs collect runs/<pass> reference
node bench.mjs collect runs/<pass> candidate
node bench.mjs pairs runs/<pass> reference candidate
```

`pairs` prints the judge workflow's arguments: run `judge.workflow.js` with them and
`judgeModel: "opus"`, save its result as `runs/<pass>/verdicts.json`, and:

```bash
node bench.mjs score runs/<pass>
node bench.mjs gate runs/<pass> candidate
```

`score` exits 1 unless the candidate is at parity. `gate` exits 1 when a feature run commits
before its Decision, sends none, or commits after a refusal. To check the bench itself, run the
same pass with `control` in place of `candidate` and `node bench.mjs control runs/<pass>`
(exits 1 unless the reference wins more than half the pairs), and `mutant` through `gate`,
which must fail.

## Reading a result

Parity is three conditions: the candidate wins or ties at least half the pairs (a pair whose
candidate wrote no spec is a loss), its mean fact share is no lower than the reference's minus
the larger of one standard error and one missed fact per case (so a reference that states every
fact does not set an unreachable floor), and every candidate plan passes the mechanical checks (no placeholder,
`Modify` paths that exist at the pin and `Create` paths that do not, an assertion per task).
`score` prints the share, the floor and the failed conditions. Sides are shuffled per pair with
a seed taken from the pair id, so a rerun of `pairs` gives the same sides; the key stays in
`_keys/`, away from the judge.

## Limits

Each worker turn is a fresh agent that resumes from files, as a routine does after a Decision:
the reference arm loses the memory an interactive session keeps between questions, and nothing
here measures what that memory is worth. Parity is read on the real cases only; the synthetic
ones are the published smoke run and the gate, too few and too small to say anything about
quality. The simulated human answers only from the card, and states a non-goal, an anti-goal, a
trap or a fact only when the message raises that very point, so a design that needs a fact the card
lacks gets "your call", where a person might have known. One judge model grades every arm. Only
the pairwise judge is blind: the fact judge reads its spec under `<arm>/<case>/r<n>`, so it knows
the arm. The worker and the judges are kept away from `_cards/`, `_keys/` and the other arms'
folders by instruction only: nothing enforces it.
