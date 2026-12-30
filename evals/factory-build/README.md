# The factory-build bench

Measures whether the factory's autonomous Build routine writes as good a spec and plan as an
interactive design session. The reference arm runs superpowers' brainstorming then
writing-plans, answered by a simulated human; the candidate arm runs Build from
`factory/` on the same issue, asking that same human only what it needs and one Decision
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
| `factory/` | the former `factory` skill, without its scripts: the default candidate, and the word table, stage cases and cold-read texts the checks read |
| `control/build.md` | Build's eight steps and nothing else: the candidate's harness without its design and plan guides |
| `bench.mjs` | the scoring functions, and the CLI that prepares runs and scores what they wrote |
| `arm.workflow.js` | the Claude Code workflow that runs one arm: worker turns per run, a simulated human answering from the card |
| `judge.workflow.js` | the workflow that judges: one pairwise judge per pair, one fact judge per run |
| `coldread.workflow.js` | the cold read: two fresh readers per card, one judge holding the skill's answer table |

The arms: `reference`, `candidate` (`--skill`, `factory/` by default), `control`
(the eight steps alone, which the reference must beat for the bench to discriminate) and
`mutant` (the candidate with the Decision paragraph of `build.md` cut out, which the gate must
catch). The candidate and the mutant also get `skills/evaluate` as `evaluate/` beside `skill/`,
the card's written form below, and the rule that a run with no subagent tool does a subagent's
work itself; the reference and control texts are pinned by a test, since runs made with them exist.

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

## The cards

A run writes each Decision as the card a person sees, in one form: an arm's `outbox/<n>.md`, and
what a Triage or Land stage run writes between `=== DECISION <n> ===` and `=== END DECISION ===`.

```
Decision
To: <recipient>
Title: <title>
Situation: <situation>
Question: <question>
Options:
1. <label>: <description>
2. <label>: <description>
Recommendation: <recommendation>
```

The recipient's language comes from the case: `prep` records it in `_cases.json`, the case's own
`language` or else the one its issue's `## Request` reads in; for a stage run, the scenario's
world names it (`writes in English` or `writes in French`, the one in the sentence naming the
card's `To:` when there are several). `cards` gathers every Decision of an arm, or of a stage
(`<root>` is then the stage run's `use` folder), or of a `--from <cards.json>` list, into
`<root>/_coldread/<arm>/`, which it first removes whole, so no earlier `coldread.json` or card
outlives a new run: per card `card.md` (what a person sees, nothing else), `card.json`, and
`stage.md`, the stage whose answer rows apply, which only the judge reads: the table knows a
Build checkpoint, a Land checkpoint and any other, so it holds `Build` for an arm's run, `Build`
or `Land` for a stage run of that name and `Triage` for any other stage, and for `--from` the
entry's own `stage` reduced the same way, or `unknown` when it has none. The arm must be a plain
name (letters, digits, `_`, `-`), since its folder is removed; then
`cards.json` (the ids), `reader.md` and `conditions.md` from `factory/cold-read.md`, and
`answers.md`, the `## Answer` section of `factory/decisions.md` (or of `--answers`).

```bash
node bench.mjs cards runs/<pass> candidate
node bench.mjs cardchecks runs/<pass> candidate
```

`cardchecks` exits 1 on any card that offers a yes or a no beside other options, shows a word of
the factory columns of `SKILL.md`'s table, is not in the recipient's language, offers one of the
options that left (the person taking the work, a dated wait, approving and starting in one
answer), or has no question or no option. For the cold read, run `coldread.workflow.js` with
`root` the absolute path of `runs/<pass>/_coldread/candidate`, `cards` the ids of its
`cards.json`, and `readerModel` and `judgeModel` (`"sonnet"` by default). Each card gets two
readers, run as `Explore` agents: those start without the session's `CLAUDE.md` files and memory,
which name the factory, and see only `reader.md` and the card. The judge reads the card, its
`stage.md`, `answers.md` and `conditions.md`, and judges each reader's answer as written against
the three conditions. It reduces the table row an option's answer matches to what a person sees
(the issue is closed, the person does the work, or the factory carries on with the answer): a
reader agrees with the table when it lands on the same one and says nothing that row rules out. Save the workflow's result as
`runs/<pass>/_coldread/candidate/coldread.json`, and:

```bash
node bench.mjs coldread runs/<pass> candidate
```

`coldread` exits 1 unless both readers of every card say what is decided, say for every option
what happens next as the answer table does, and tell every option apart. A card with no result
fails.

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
