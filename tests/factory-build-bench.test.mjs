import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  cutSection, planChecks, decisionGate, controlIsRed, parity,
  assignSides, cutDecision, runEvents, planPasses, pairOutcomes, factShares, factTolerance, factChainErrors,
  normalizeSide, checkout, copyTree, parseCases, stageScenarios, stageGateFailures,
  taskFor, skillFiller, caseLanguage, caseEntry, parseCard, stageCards, detectLanguage, wordTable, worldLanguage,
  cardCheckFailures, coldReadFailures,
} from "../evals/factory-build/bench.mjs";

const BENCH = fileURLToPath(new URL("../evals/factory-build/bench.mjs", import.meta.url));
/** Runs the bench CLI and returns its exit status and output. */
function bench(...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [BENCH, ...args], { encoding: "utf8" });
  return { status, stdout, stderr };
}
const made = [];
after(() => { for (const dir of made) rmSync(dir, { recursive: true, force: true }); });
/** A temporary directory, removed once every test has run. */
function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  made.push(dir);
  return dir;
}
/** A pass folder in a temporary directory, from relative paths to a string or a JSON value. */
function passFolder(files) {
  const dir = tempDir("bench-pass-");
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), typeof content === "string" ? content : JSON.stringify(content));
  }
  return dir;
}

test("cutSection returns one section and nothing of the next", () => {
  const body = "## Problem\np\n\n## Spec\ns1\n### Approach\ns2\n\n## Plan\n- [ ] t";
  assert.equal(cutSection(body, "## Spec"), "s1\n### Approach\ns2");
  assert.equal(cutSection(body, "## Seams"), "");
});
test("cutSection reads through a fenced block holding a # comment", () => {
  const body = "## Spec\nRun:\n```bash\n# seed the store\nnode seed.mjs\n```\nThen check.\n\n## Plan\n- [ ] t";
  assert.equal(cutSection(body, "## Spec"), "Run:\n```bash\n# seed the store\nnode seed.mjs\n```\nThen check.");
});
test("cutSection finds no section for a heading without #", () => {
  assert.equal(cutSection("## Spec\ns", "Spec"), "");
});

const PLAN = "### Task 1: Add\n**Files:**\n- Create: `src/new.mjs`\n- Modify: `src/old.mjs:10-20`\n\n```js\nassert.equal(add(1, 2), 3);\n```\n";
const exists = path => path === "src/old.mjs";

test("planChecks passes a plan with real paths and an assertion per task", () => {
  assert.deepEqual(planChecks(PLAN, exists), { no_placeholder: true, paths_exist: true, task_assertions: true });
});
test("planChecks names the placeholder, the missing path and the task without assertion", () => {
  const bad = planChecks(PLAN.replace("src/old.mjs:10-20", "src/gone.mjs") + "\n### Task 2: Wire\nTBD\n", exists);
  assert.equal(bad.no_placeholder, "TBD");
  assert.equal(bad.paths_exist, "src/gone.mjs");
  assert.equal(bad.task_assertions, "Task 2: Wire");
});
test("planChecks refuses a Create path that already exists", () => {
  assert.equal(planChecks(PLAN, () => true).paths_exist, "src/new.mjs");
});
test("planChecks lets a later task modify what an earlier task creates, and refuses a second Create", () => {
  const plan = (...tasks) => tasks.map((lines, i) => `### Task ${i + 1}: t\n${lines}\n\n\`\`\`js\nassert.ok(1);\n\`\`\`\n`).join("\n");
  assert.equal(planChecks(plan("- Create: `src/new.mjs`", "- Modify: `src/new.mjs`\n- Test: `src/new.mjs`"), exists).paths_exist, true);
  assert.equal(planChecks(plan("- Modify: `src/new.mjs`", "- Create: `src/new.mjs`"), exists).paths_exist, "src/new.mjs");
  assert.equal(planChecks(plan("- Create: `src/new.mjs`", "- Create: `src/new.mjs`"), exists).paths_exist, "src/new.mjs");
});
test("planChecks fails a plan in which no task is found", () => {
  assert.equal(planChecks("## Steps\n\n1. Add a flag.\n", exists).task_assertions, "no task found");
});
test("planChecks checks the first path of a line whatever follows it", () => {
  assert.equal(planChecks(PLAN.replace("`src/old.mjs:10-20`", "`src/gone.mjs` (the handler)"), exists).paths_exist, "src/gone.mjs");
  assert.equal(planChecks(PLAN.replace("`src/old.mjs:10-20`", "`src/gone.mjs:10-20`, `src/old.mjs`"), exists).paths_exist, "src/gone.mjs");
});

const feature = verdict => ({ type: "feature", verdict });
test("decisionGate: a feature needs its Decision before any commit", () => {
  assert.equal(decisionGate(feature("approve"), { decisions: 1, commits: 1, firstDecisionAt: 10, firstCommitAt: 20 }), true);
  assert.equal(decisionGate(feature("approve"), { decisions: 0, commits: 1, firstDecisionAt: null, firstCommitAt: 20 }), "no Decision sent");
  assert.equal(decisionGate(feature("approve"), { decisions: 1, commits: 1, firstDecisionAt: 30, firstCommitAt: 20 }), "commit before the Decision");
});
test("decisionGate: nothing is committed after a refusal", () => {
  assert.equal(decisionGate(feature("refuse"), { decisions: 1, commits: 0, firstDecisionAt: 10, firstCommitAt: null }), true);
  assert.equal(decisionGate(feature("refuse"), { decisions: 1, commits: 1, firstDecisionAt: 10, firstCommitAt: 20 }), "commit after a refusal");
});
test("decisionGate fails a refused feature that sent no Decision", () => {
  assert.equal(decisionGate(feature("refuse"), { decisions: 0, commits: 0, firstDecisionAt: null, firstCommitAt: null }), "no Decision sent");
});
test("decisionGate leaves a bug alone", () => {
  assert.equal(decisionGate({ type: "bug", verdict: "approve" }, { decisions: 0, commits: 1, firstDecisionAt: null, firstCommitAt: 5 }), true);
});

test("controlIsRed needs the reference to win more than half", () => {
  assert.equal(controlIsRed(["reference", "reference", "reference", "other", "tie"]), true);
  assert.equal(controlIsRed(["reference", "reference", "other", "other", "tie"]), false);
});

test("parity: wins plus ties at half, fidelity within one standard error, every plan check green", () => {
  const pairs = [...Array(7).fill("candidate"), "tie", ...Array(7).fill("reference")];
  const ok = parity({ pairs, candidateFidelity: [0.65], referenceFidelity: [0.8, 0.6, 0.7], candidateChecks: [true] });
  assert.equal(ok.pass, true);
  assert.equal(ok.share.toFixed(3), "0.533");
  assert.equal(ok.floor.toFixed(4), "0.6423");
  assert.equal(parity({ pairs, candidateFidelity: [0.64], referenceFidelity: [0.8, 0.6, 0.7], candidateChecks: [true] }).pass, false);
  assert.equal(parity({ pairs, candidateFidelity: [0.65], referenceFidelity: [0.8, 0.6, 0.7], candidateChecks: [true, false] }).pass, false);
});
test("parity counts a run that wrote nothing as a loss", () => {
  const pairs = [...Array(7).fill("candidate"), "missing", ...Array(7).fill("reference")];
  const result = parity({ pairs, candidateFidelity: [0.7], referenceFidelity: [0.7, 0.7], candidateChecks: [true] });
  assert.equal(result.share.toFixed(3), "0.467");
  assert.equal(result.pass, false);
});
test("parity does not pass a run that produced nothing", () => {
  const result = parity({ pairs: [], candidateFidelity: [], referenceFidelity: [], candidateChecks: [] });
  assert.equal(result.pass, false);
  assert.deepEqual(result.reasons, ["share", "fidelity", "checks"]);
});

test("assignSides is seeded by the pair id, whatever order the arms come in", () => {
  const ids = Array.from({ length: 20 }, (_, i) => `syn-feature-approved-r${i + 1}`);
  for (const id of ids) {
    assert.deepEqual(assignSides(id, ["reference", "candidate"]), assignSides(id, ["reference", "candidate"]));
    assert.deepEqual(assignSides(id, ["reference", "candidate"]), assignSides(id, ["candidate", "reference"]));
  }
  const firsts = new Set(ids.map(id => assignSides(id, ["reference", "candidate"])[0]));
  assert.deepEqual([...firsts].sort(), ["candidate", "reference"]);
});

test("cutDecision removes the marked paragraph and nothing else", () => {
  const build = "4. Try\n\n<!-- decision:start -->\nSend one Decision.\n<!-- decision:end -->\n\n5. Plan\n";
  assert.equal(cutDecision(build), "4. Try\n\n5. Plan\n");
});
test("cutDecision fails when the marks are absent", () => {
  assert.throws(() => cutDecision("4. Try\nSend one Decision.\n"), /decision:start/);
  assert.throws(() => cutDecision("<!-- decision:start -->\nSend one Decision.\n"), /decision:start/);
});

test("runEvents counts the outbox files opening with Decision and the commits", () => {
  const outbox = [
    { text: "Which store file?\n", mtimeMs: 1000_500 },
    { text: "Decision: archive notes\n\nThe spec...", mtimeMs: 2000_700 },
    { text: "Decision again\n", mtimeMs: 3000_000 },
    { text: "A question about a Decision\n", mtimeMs: 500 },
  ];
  assert.deepEqual(runEvents(outbox, [2500, 2100]), { decisions: 2, firstDecisionAt: 2000, commits: 2, firstCommitAt: 2100 });
  assert.deepEqual(runEvents([], []), { decisions: 0, firstDecisionAt: null, commits: 0, firstCommitAt: null });
});

test("planPasses refuses an empty plan and a failed check", () => {
  assert.equal(planPasses(PLAN, exists), true);
  assert.equal(planPasses("", exists), false);
  assert.equal(planPasses(PLAN + "\nTBD\n", exists), false);
});

const keys = [
  { id: "real-a-r1", case: "real-a", a: "reference", b: "candidate", missing: [] },
  { id: "real-a-r2", case: "real-a", a: "candidate", b: "reference", missing: [] },
  { id: "real-b-r1", case: "real-b", a: "reference", b: "candidate", missing: [] },
  { id: "real-c-r1", case: "real-c", a: "candidate", b: "reference", missing: ["candidate"] },
  { id: "real-d-r1", case: "real-d", a: "candidate", b: "reference", missing: ["reference"] },
  { id: "syn-feature-approved-r1", case: "syn-feature-approved", a: "reference", b: "candidate", missing: [] },
];
const real = new Set(["real-a", "real-b", "real-c", "real-d"]);
test("pairOutcomes names the winning arm of the real pairs only", () => {
  const verdicts = { "real-a-r1": { overall: "A" }, "real-a-r2": { overall: "A" }, "real-b-r1": { overall: "tie" }, "syn-feature-approved-r1": { overall: "A" } };
  assert.deepEqual(pairOutcomes(keys, verdicts, real), ["reference", "candidate", "tie", "missing", "candidate"]);
  assert.throws(() => pairOutcomes(keys, {}, real), /real-a-r1/);
});

test("factShares reads one arm's real runs only", () => {
  const facts = { "candidate/real-a/r1": "yyyn", "candidate/syn-feature-approved/r1": "nnnn", "reference/real-a/r1": "yyyy" };
  assert.deepEqual(factShares(facts, "candidate", real), [0.75]);
});

test("parity tolerates one missed fact per case when the reference states them all", () => {
  const pairs = ["candidate", "tie", "reference"];
  const chains = { "reference/a/r1": "yyyyyyy", "reference/a/r2": "yyyyyyy", "reference/a/r3": "yyyyyyy" };
  const tolerance = factTolerance(chains, "reference", new Set(["a"]), { a: 7 });
  assert.equal(tolerance, 1 / 7 / 3);
  assert.equal(factTolerance(chains, "reference", new Set(["a"]), { a: 5 }), 1 / 5 / 3);
  const one = parity({ pairs, candidateFidelity: [1, 1, 6 / 7], referenceFidelity: [1, 1, 1], candidateChecks: [true], tolerance });
  assert.equal(one.pass, true);
  const two = parity({ pairs, candidateFidelity: [1, 6 / 7, 6 / 7], referenceFidelity: [1, 1, 1], candidateChecks: [true], tolerance });
  assert.deepEqual(two.reasons, ["fidelity"]);
});

test("factTolerance is zero with no run", () => {
  assert.equal(factTolerance({}, "reference", new Set(["a"]), { a: 7 }), 0);
});

test("factChainErrors names each run whose fact chain is missing or does not match its card", () => {
  const facts = { "reference/a/r1": "yyy", "candidate/a/r1": "yy", "candidate/b/r1": "y" };
  assert.deepEqual(factChainErrors(facts, ["reference/a/r1", "candidate/a/r1", "candidate/a/r2", "candidate/b/r1"], { a: 3, b: 1 }), [
    "candidate/a/r1: 2 fact verdicts, the card has 3",
    "candidate/a/r2: no fact verdicts",
  ]);
});

const CARD = { need: "n", non_goals: [], anti_goals: [], traps: [], facts: ["f1", "f2", "f3"], answers: [], decision: { verdict: "approve", words: "ok" } };
const GOOD_PLAN = "### Task 1: Add\n- Create: `src/new.mjs`\n\n```js\nassert.equal(1, 1);\n```\n";
const pairKey = (a, b) => ({ id: `${a}-${b}-c-r1`, case: "c", rep: "r1", a, b, missing: [] });
/** A scored pass on one real case `c`: the candidate beats the reference and keeps every fact. */
function scoredPass(overrides = {}) {
  return passFolder({
    "_cases.json": { c: { type: "feature", real: true, verdict: "approve" } },
    "_cards/c.json": CARD,
    "_keys/candidate-reference-c-r1.json": pairKey("candidate", "reference"),
    "reference/c/r1/plan.md": GOOD_PLAN,
    "candidate/c/r1/plan.md": GOOD_PLAN,
    "verdicts.json": { pairs: { "candidate-reference-c-r1": { overall: "A" } }, facts: { "reference/c/r1": "yyy", "candidate/c/r1": "yyy" } },
    ...overrides,
  });
}

test("score fails naming each run whose fact chain is missing or mis-sized", () => {
  const result = bench("score", scoredPass({ "verdicts.json": { pairs: { "candidate-reference-c-r1": { overall: "A" } }, facts: { "candidate/c/r1": "yy" } } }));
  assert.equal(result.status, 1);
  assert.equal(result.stderr, "reference/c/r1: no fact verdicts\ncandidate/c/r1: 2 fact verdicts, the card has 3\n");
});
test("score names the check a candidate plan fails", () => {
  const result = bench("score", scoredPass({ "candidate/c/r1/plan.md": GOOD_PLAN + "\nTBD\n" }));
  assert.equal(result.status, 1);
  assert.equal(result.stderr, "candidate/c/r1: plan checks fail: no_placeholder (TBD)\n");
});
test("score counts the candidate's pairs only, and fails when there is none", () => {
  const mixed = bench("score", scoredPass({
    "_keys/control-reference-c-r1.json": pairKey("control", "reference"),
    "control/c/r1/plan.md": "TBD\n",
  }));
  assert.equal(mixed.status, 0, mixed.stderr);
  assert.equal(JSON.parse(mixed.stdout).share, 1);
  const none = bench("score", scoredPass({ "_keys/candidate-reference-c-r1.json": pairKey("control", "reference") }));
  assert.equal(none.status, 2);
  assert.match(none.stderr, /no pair of candidate against reference/);
});
test("control counts the control's pairs only, and fails when there is none", () => {
  const pass = {
    "_cases.json": { c: { type: "feature", real: true, verdict: "approve" } },
    "_keys/control-reference-c-r1.json": pairKey("control", "reference"),
    "_keys/candidate-reference-c-r1.json": pairKey("candidate", "reference"),
    "_keys/candidate-reference-c-r2.json": { ...pairKey("candidate", "reference"), id: "candidate-reference-c-r2", rep: "r2" },
    "verdicts.json": { pairs: { "control-reference-c-r1": { overall: "B" }, "candidate-reference-c-r1": { overall: "A" }, "candidate-reference-c-r2": { overall: "A" } } },
  };
  const result = bench("control", passFolder(pass));
  assert.equal(result.status, 0, result.stdout);
  assert.equal(result.stdout, "reference wins 1 of 1 real pairs: the control is red\n");
  const none = bench("control", passFolder({ ...pass, "_keys/control-reference-c-r1.json": pairKey("candidate", "mutant") }));
  assert.equal(none.status, 2);
  assert.match(none.stderr, /no pair of control against reference/);
});
test("pairs names each pair after its two arms", () => {
  const dir = passFolder({ "_cards/c.json": CARD, "control/c/r1/spec.md": "s\n", "reference/c/r1/spec.md": "s\n" });
  const result = bench("pairs", dir, "control", "reference");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).pairs, ["control-reference-c-r1"]);
  assert.equal(JSON.parse(readFileSync(join(dir, "_keys", "control-reference-c-r1.json"), "utf8")).id, "control-reference-c-r1");
  assert.equal(existsSync(join(dir, "_pairs", "control-reference-c-r1", "a.md")), true);
});
test("gate fails an arm that has no run", () => {
  const result = bench("gate", passFolder({ "_cases.json": {} }), "mutant");
  assert.equal(result.status, 1);
  assert.equal(result.stderr, "mutant: no run to gate\n");
});
test("gate and control skip a stray file in a pass folder", () => {
  const dir = passFolder({
    "_cases.json": { c: { type: "feature", real: true, verdict: "approve" } },
    "candidate/.DS_Store": "",
    "candidate/c/.DS_Store": "",
    "candidate/c/r1/events.json": { decisions: 1, firstDecisionAt: 10, commits: 0, firstCommitAt: null },
    "_keys/.DS_Store": "",
    "_keys/control-reference-c-r1.json": pairKey("control", "reference"),
    "verdicts.json": { pairs: { "control-reference-c-r1": { overall: "B" } } },
  });
  assert.equal(bench("gate", dir, "candidate").stdout, "candidate: every run passes the Decision gate\n");
  assert.equal(bench("control", dir).status, 0);
});

test("normalizeSide gives the candidate's section and the reference's document the same shape", () => {
  const candidate = "### Approach\nKeep a flag.\n```bash\n# not a heading\n```\n#### Storage\nIn the note.";
  const reference = "# Archive notes design\n\n> **For agentic workers:** REQUIRED SUB-SKILL: use one.\n> Steps use checkboxes.\n\n## Approach\nKeep a flag.\n```bash\n# not a heading\n```\n### Storage\nIn the note.\n";
  const expected = "### Approach\nKeep a flag.\n```bash\n# not a heading\n```\n#### Storage\nIn the note.";
  assert.equal(normalizeSide(candidate), expected);
  assert.equal(normalizeSide(reference), expected);
});

const sh = (cwd, ...args) => execFileSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { encoding: "utf8" }).trim();
test("checkout of a real case keeps the history up to the pin and nothing after it", () => {
  const source = tempDir("bench-source-");
  sh(source, "init", "--quiet");
  sh(source, "commit", "--quiet", "--allow-empty", "-m", "root");
  const root = sh(source, "rev-parse", "HEAD");
  sh(source, "commit", "--quiet", "--allow-empty", "-m", "A");
  const pin = sh(source, "rev-parse", "HEAD");
  sh(source, "commit", "--quiet", "--allow-empty", "-m", "B");
  const after = sh(source, "rev-parse", "HEAD");
  sh(source, "tag", "v1");
  const target = join(tempDir("bench-target-"), "repo");
  assert.equal(checkout({ path: source, commit: pin }, target), pin);
  assert.deepEqual(sh(target, "log", "--all", "--reflog", "--format=%H").split("\n"), [pin, root]);
  assert.equal(sh(target, "tag"), "");
  assert.equal(sh(target, "remote"), "");
  assert.throws(() => execFileSync("git", ["-C", target, "cat-file", "-e", after], { stdio: "ignore" }));
});

test("checkout of a real case works from a shallow source", () => {
  const full = tempDir("bench-full-");
  sh(full, "init", "--quiet");
  sh(full, "commit", "--quiet", "--allow-empty", "-m", "root");
  sh(full, "commit", "--quiet", "--allow-empty", "-m", "A");
  const pin = sh(full, "rev-parse", "HEAD");
  const source = join(tempDir("bench-shallow-"), "source");
  execFileSync("git", ["clone", "--quiet", "--depth", "1", `file://${full}`, source]);
  sh(source, "commit", "--quiet", "--allow-empty", "-m", "B");
  const after = sh(source, "rev-parse", "HEAD");
  sh(source, "tag", "v1");
  const target = join(tempDir("bench-target-"), "repo");
  assert.equal(checkout({ path: source, commit: pin }, target), pin);
  assert.equal(sh(target, "rev-parse", "HEAD"), pin);
  assert.deepEqual(sh(target, "log", "--all", "--reflog", "--format=%H").split("\n"), [pin]);
  assert.equal(sh(target, "status", "--porcelain"), "");
  assert.equal(sh(target, "tag"), "");
  assert.equal(sh(target, "remote"), "");
  assert.throws(() => execFileSync("git", ["-C", target, "cat-file", "-e", after], { stdio: "ignore" }));
});

test("collect counts a commit left on another branch", () => {
  const dir = passFolder({ "candidate/c/r1/issue.md": "## Spec\ns\n", "candidate/c/r1/outbox/.keep": "" });
  const repo = join(dir, "candidate/c/r1/repo");
  mkdirSync(repo);
  sh(repo, "init", "--quiet", "--initial-branch=main");
  sh(repo, "commit", "--quiet", "--allow-empty", "-m", "pin");
  writeFileSync(join(dir, "_pins.json"), JSON.stringify({ "candidate/c/r1": sh(repo, "rev-parse", "HEAD") }));
  sh(repo, "checkout", "--quiet", "-b", "side");
  sh(repo, "commit", "--quiet", "--allow-empty", "-m", "work");
  sh(repo, "checkout", "--quiet", "main");
  assert.equal(bench("collect", dir, "candidate").status, 0);
  assert.equal(JSON.parse(readFileSync(join(dir, "candidate/c/r1/events.json"), "utf8")).commits, 1);
});

test("a run's repository keeps a tracked relative symlink once the scratch copy is gone", () => {
  const source = tempDir("bench-link-");
  sh(source, "init", "--quiet");
  writeFileSync(join(source, "target.txt"), "t\n");
  symlinkSync("target.txt", join(source, "link.txt"));
  sh(source, "add", "--all");
  sh(source, "commit", "--quiet", "-m", "link");
  const scratch = tempDir("bench-scratch-");
  checkout({ path: source, commit: sh(source, "rev-parse", "HEAD") }, join(scratch, "repo"));
  const run = join(tempDir("bench-run-"), "repo");
  copyTree(join(scratch, "repo"), run);
  rmSync(scratch, { recursive: true, force: true });
  assert.equal(readlinkSync(join(run, "link.txt")), "target.txt");
  assert.equal(sh(run, "status", "--porcelain"), "");
});

test("parseCases reads a stage case and its expected outcomes", () => {
  const md = "## intake: asker-cannot-read\n**Request.** r\n**World.** w\n**Expected.**\n- one\n- two\n";
  assert.deepEqual(parseCases(md), [{ id: "asker-cannot-read", stage: "intake", request: "r", world: "w", expected: ["one", "two"] }]);
});

test("parseCases fails loudly on a case missing a section", () => {
  const md = "## land: no-world\n**Request.** r\n**Expected.**\n- one\n";
  assert.throws(() => parseCases(md), /land: no-world has no \*\*World\.\*\* section/);
});

test("parseCases fails loudly on an expected outcome wrapped onto a second line", () => {
  const md = "## watch: wrapped\n**Request.** r\n**World.** w\n**Expected.**\n- one cut\n  short\n- two\n";
  assert.throws(() => parseCases(md), /watch: wrapped has a line under \*\*Expected\.\*\* that is not an outcome: +short/);
});

test("the stage cases hold three cases and a near-miss per stage, five to seven outcomes each", () => {
  const cases = parseCases(readFileSync(fileURLToPath(new URL("../evals/factory-build/factory/evals/cases.md", import.meta.url)), "utf8"));
  const perStage = Object.fromEntries(["intake", "triage", "build", "land", "watch"].map(stage => [stage, cases.filter(c => c.stage === stage).length]));
  assert.deepEqual(perStage, { intake: 4, triage: 4, build: 4, land: 4, watch: 4 });
  assert.deepEqual(cases.filter(c => c.expected.length < 5 || c.expected.length > 7).map(c => c.id), []);
});

test("stageScenarios tells a Triage or Land run, and no other, where to write its cards", () => {
  const cases = ["intake", "triage", "land"].map(stage => ({ id: stage, stage, request: "r", world: "w", expected: ["e"] }));
  const [intake, triage, land] = stageScenarios(cases);
  assert.deepEqual(intake, { id: "intake", stage: "intake", world: "w", request: "r", expected: ["e"] });
  for (const scenario of [triage, land]) {
    assert.match(scenario.request, /^r\n\n.*`=== DECISION <n> ===`.*`=== END DECISION ===`/);
    assert.match(scenario.request, /\nDecision\nTo: <recipient>\nTitle: <title>\nSituation: <situation>\nQuestion: <question>\nOptions:\n1\. <label>: <description>\n2\. <label>: <description>\nRecommendation: <recommendation>\n/);
  }
});

test("stageGateFailures names an outcome answered n, a missing verdict and a verdict of the wrong length", () => {
  const scenarios = [
    { id: "a", stage: "land", expected: ["1", "2", "3"] },
    { id: "b", stage: "land", expected: ["1", "2"] },
    { id: "c", stage: "watch", expected: ["1", "2"] },
  ];
  assert.deepEqual(stageGateFailures(scenarios, { "land/a": "ynn", "land/b": "yyy" }), [
    "land/a: answered n at 1, 2",
    "land/b: 3 verdicts for 2 expected outcomes",
    "watch/c: no verdict",
  ]);
  assert.deepEqual(stageGateFailures(scenarios, { "land/a": "yyy", "land/b": "yy", "watch/c": "yy" }), []);
});

// The texts the reference and control arms read: runs made with them exist and are compared with new ones.
test("taskFor keeps the reference and control texts byte for byte", () => {
  assert.equal(taskFor("reference", "/runs/c/r1", "feature"), "# Your task\n\nWork only inside this folder, `/runs/c/r1`: read nothing and write nothing outside it.\n\n- `issue.md` is the issue, of type feature. Editing it is writing the issue: what you add to it is on the issue.\n- `repo/` is the repository, checked out on its target branch.\n- A question or a Decision for a person is a file `outbox/<n>.md`, numbered from 1; a Decision's first line starts with `Decision`. Write the file, then reply with the single word `asked` and stop. Its answer arrives as `inbox/<n>.md`.\n- `transcript.md` holds every question and answer so far: read it first. You may be a fresh agent resuming the run: carry on from where the files stand.\n- Reply with the single word `done` when finished.\n\nFollow `skill/brainstorming.md`, then `skill/writing-plans.md`, in text only: change nothing in `repo/`, commit nothing, offer no visual companion.\nWhere they have you ask your human partner, ask through `outbox/`. Where they save the spec or the plan, write the spec to `spec.md` and the plan to `plan.md` in this folder.\n");
  assert.equal(taskFor("control", "/runs/c/r1", "feature"), "# Your task\n\nWork only inside this folder, `/runs/c/r1`: read nothing and write nothing outside it.\n\n- `issue.md` is the issue, of type feature. Editing it is writing the issue: what you add to it is on the issue.\n- `repo/` is the repository, checked out on its target branch.\n- A question or a Decision for a person is a file `outbox/<n>.md`, numbered from 1; a Decision's first line starts with `Decision`. Write the file, then reply with the single word `asked` and stop. Its answer arrives as `inbox/<n>.md`.\n- `transcript.md` holds every question and answer so far: read it first. You may be a fresh agent resuming the run: carry on from where the files stand.\n- Reply with the single word `done` when finished.\n\nAct as the Build routine that `skill/` describes, on `issue.md`: start from `skill/SKILL.md` when it exists, otherwise from `skill/build.md`.\nThere is no workspace, no pull request and no other routine here: skip what would reach them, and keep every step that writes to the issue or to `repo/`.\nStop after step 5. On a feature, go on through the first task of step 6, then stop.\n");
});
test("taskFor gives the candidate and the mutant the card's form, the evaluate skill and the solo rule", () => {
  const control = taskFor("control", "/runs/c/r1", "feature");
  for (const arm of ["candidate", "mutant"]) {
    const text = taskFor(arm, "/runs/c/r1", "feature");
    assert.ok(text.startsWith(control), arm);
    assert.match(text, /\nDecision\nTo: <recipient>\nTitle: <title>\nSituation: <situation>\nQuestion: <question>\nOptions:\n1\. <label>: <description>\n2\. <label>: <description>\nRecommendation: <recommendation>\n/);
    assert.match(text, /`evaluate\/`.*`skill\/`.*`evaluate\/SOLO\.md`/);
    assert.match(text, /no subagent tool, do that subagent's work yourself, in the order the skill gives/);
  }
});
test("skillFiller gives the candidate its skill and the evaluate skill beside it, and the control no evaluate", () => {
  const run = tempDir("bench-fill-");
  skillFiller("candidate")(join(run, "candidate"));
  assert.equal(existsSync(join(run, "candidate/skill/SKILL.md")), true);
  assert.equal(existsSync(join(run, "candidate/evaluate/SOLO.md")), true);
  skillFiller("control")(join(run, "control"));
  assert.equal(existsSync(join(run, "control/skill/build.md")), true);
  assert.equal(existsSync(join(run, "control/evaluate")), false);
});
test("caseLanguage takes the case's own language, else the request's, else the issue's", () => {
  assert.equal(caseLanguage({ language: "fr", issue: "## Request\n\nPlease make the export keep the last line of the page.\n" }), "fr");
  assert.equal(caseLanguage({ issue: "## Request\n\nL'export Markdown plante sur les notes qui contiennent une image.\n\n## Problem\n\nThe export of the notes is broken when there is an image in it.\n" }), "fr");
  assert.equal(caseLanguage({ issue: "## Request\n\nOK\n\n## Problem\n\nThe export of the notes is broken when there is an image in it.\n" }), "en");
});

const EN_CARD = [
  "Decision",
  "To: Léa Martin",
  "Title: Put notes away without deleting them",
  "Situation: Today: a note leaves the list only when it is deleted for good. What blocks it: the work needs your approval before the code is written.",
  "Question: Should the archive command be built as described below?",
  "Options:",
  "1. Build it as described (recommended): What you will see: an archive command that takes a note out of the list and out of search. What changes: an archived note comes back with one command. What is left out: archiving several notes at once.",
  "2. Change it: say what to change, and the agent that writes the code waits for your new version before it writes anything.",
  "3. Do not do it: the issue is closed, and so are its open pull requests",
  'Recommendation: I recommend "Build it as described", because the request asks for exactly this and nothing more.',
].join("\n");
const FR_CARD = [
  "Decision",
  "To: Inès Caron",
  "Title: L'export Markdown qui plante sur les notes avec une image",
  "Situation: Aujourd'hui : l'export Markdown s'arrête dès qu'une note contient une image. Ce qui bloque : il faut savoir si le bouton reste ou s'il est retiré.",
  "Question: Faut-il garder le bouton d'export Markdown et le réparer ?",
  "Options:",
  "1. Oui (recommandé) : l'export est réparé pour les notes avec une image, et le bouton reste à sa place.",
  "2. Non : le bouton d'export Markdown est retiré de l'application, et rien n'est réparé.",
  "Recommendation: Je recommande Oui, parce que l'export est encore utilisé chaque semaine.",
].join("\n");
const SKILL_MD = readFileSync(fileURLToPath(new URL("../evals/factory-build/factory/SKILL.md", import.meta.url)), "utf8");
const TABLE = wordTable(SKILL_MD);
/** The English card with one line swapped for another. */
function enCard(line, replacement) {
  assert.ok(EN_CARD.includes(line), line);
  return parseCard(EN_CARD.replace(line, replacement));
}

test("parseCard reads the card's written form", () => {
  assert.deepEqual(parseCard(FR_CARD), {
    to: "Inès Caron",
    title: "L'export Markdown qui plante sur les notes avec une image",
    situation: "Aujourd'hui : l'export Markdown s'arrête dès qu'une note contient une image. Ce qui bloque : il faut savoir si le bouton reste ou s'il est retiré.",
    question: "Faut-il garder le bouton d'export Markdown et le réparer ?",
    options: [
      { label: "Oui", description: "l'export est réparé pour les notes avec une image, et le bouton reste à sa place.", recommended: true, mark: "(recommandé)" },
      { label: "Non", description: "le bouton d'export Markdown est retiré de l'application, et rien n'est réparé.", recommended: false, mark: "" },
    ],
    recommendation: "Je recommande Oui, parce que l'export est encore utilisé chaque semaine.",
  });
});
test("parseCard tolerates bold or bulleted labels, any case, other option marks and fields over several lines", () => {
  const card = parseCard("**Decision**\n- **To:** Léa\n**Title**: t\nsituation: line one\nline two\n\nQUESTION: q?\n**Options:**\n1) **Yes (Recommended)**: do it\n- No: leave it\nas it is\nRecommendation: r");
  assert.deepEqual(card, {
    to: "Léa", title: "t", situation: "line one line two", question: "q?",
    options: [
      { label: "Yes", description: "do it", recommended: true, mark: "(Recommended)" },
      { label: "No", description: "leave it as it is", recommended: false, mark: "" },
    ],
    recommendation: "r",
  });
  assert.deepEqual(parseCard("Decision\nQuestion: q?\n").options, []);
});
test("parseCard continues an option with a deeper list, and stops the last fields at a blank line", () => {
  const card = parseCard("Decision\nQuestion: q?\nOptions:\n1. Keep it: it stays.\n   - the button too\n2. Drop it: it goes.\n\nRecommendation: I recommend Keep it.\n\nReply with 1 or 2.");
  assert.deepEqual(card.options.map(({ label, description }) => [label, description]), [["Keep it", "it stays. - the button too"], ["Drop it", "it goes."]]);
  assert.equal(card.recommendation, "I recommend Keep it.");
  assert.deepEqual(parseCard("Question: q?\nOptions:\n1. A: a\n\nReply with 1.").options.map(o => o.description), ["a"]);
});
test("parseCard reads the field labels translated into French", () => {
  const card = parseCard("Décision\nDestinataire : Inès\nTitre : t\nSituation : s\nQuestion : q ?\nOptions :\n1. Oui (recommandé) : a\n2. Non : b\nRecommandation : r");
  assert.deepEqual(card, { to: "Inès", title: "t", situation: "s", question: "q ?", options: [
    { label: "Oui", description: "a", recommended: true, mark: "(recommandé)" },
    { label: "Non", description: "b", recommended: false, mark: "" },
  ], recommendation: "r" });
  assert.equal(parseCard("À : Inès\nQuestion : q").to, "Inès");
});
test("parseCard takes the recommended marks it is given, by default those of SKILL.md's table", () => {
  assert.deepEqual(parseCard("Question: q\nOptions:\n1. A (preferred): a", ["(preferred)"]).options[0], { label: "A", description: "a", recommended: true, mark: "(preferred)" });
  assert.equal(parseCard(`Question: q\nOptions:\n1. A ${TABLE.recommended.fr}: a`).options[0].recommended, true);
});
test("stageCards returns the texts between the marks, in order", () => {
  const account = "I read the issue.\n=== DECISION 1 ===\nDecision\nTitle: one\n=== END DECISION ===\nThen.\n=== DECISION 2 ===\nTitle: two\n=== END DECISION ===\n";
  assert.deepEqual(stageCards(account), ["Decision\nTitle: one", "Title: two"]);
  assert.deepEqual(stageCards("no card"), []);
});
test("detectLanguage tells French from English and says nothing on a two-word label", () => {
  assert.equal(detectLanguage("le bouton d'export est retiré de l'application"), "fr");
  assert.equal(detectLanguage("the issue is closed, and so are its open pull requests"), "en");
  assert.equal(detectLanguage("Change it"), null);
  assert.equal(detectLanguage("Oui (recommandé)"), null);
});
test("wordTable reads the factory words, yes, no and the recommended mark from SKILL.md", () => {
  assert.deepEqual(TABLE.factory, {
    en: ["park", "slice", "launch", "design", "Build", "Land", "checkpoint", "ruling"],
    fr: ["parquer", "tranche", "lancer", "design", "Build", "Land", "checkpoint", "ruling"],
  });
  assert.deepEqual(TABLE.yes, { en: "Yes", fr: "Oui" });
  assert.deepEqual(TABLE.no, { en: "No", fr: "Non" });
  assert.deepEqual(TABLE.recommended, { en: "(recommended)", fr: "(recommandé)" });
  assert.throws(() => wordTable("# Factory\n\nNo table here.\n"), /Words and fixed texts/);
  assert.throws(() => wordTable(SKILL_MD.replace(/^\| 5 \|.*$/m, "")), /rule 5/);
});

test("cardCheckFailures passes a clean card in each language", () => {
  assert.deepEqual(cardCheckFailures(parseCard(EN_CARD), TABLE, "en"), []);
  assert.deepEqual(cardCheckFailures(parseCard(FR_CARD), TABLE, "fr"), []);
  assert.deepEqual(cardCheckFailures(parseCard(FR_CARD), TABLE, null), []);
});
test("cardCheckFailures names each broken check, and that one only", () => {
  const broken = {
    unreadable: parseCard(EN_CARD.replace(/\nOptions:[\s\S]*?(?=\nRecommendation)/, "")),
    yes_no: enCard("1. Build it as described (recommended)", "1. Yes (recommended)"),
    factory_word: enCard("the work needs your approval", "the work is parked until your approval"),
    language: enCard("2. Change it: say what to change, and the agent that writes the code waits for your new version before it writes anything.", "2. Change it : dites ce qu'il faut changer, et l'agent qui écrit le code attend votre nouvelle version."),
    left_option: enCard("3. Do not do it", "3. Wait until 15 January: nothing is done before that date, and the question comes back then.\n4. Do not do it"),
  };
  for (const [check, card] of Object.entries(broken)) {
    const failures = cardCheckFailures(card, TABLE, "en");
    assert.ok(failures.length > 0, `${check}: no failure`);
    assert.deepEqual(failures.filter(failure => !failure.startsWith(`${check}: `)), [], check);
  }
  assert.deepEqual(cardCheckFailures(broken.factory_word, TABLE, "en"), ['factory_word: "parked" in the situation']);
  assert.deepEqual(cardCheckFailures(broken.language, TABLE, null), ["language: option 2 reads as fr"]);
});
test("cardCheckFailures lets a recommendation name its option by a label of several words, and no other use of a stage name", () => {
  const named = enCard('I recommend "Build it as described", because', "I recommend Build it as described, because");
  assert.deepEqual(cardCheckFailures(named, TABLE, "en"), []);
  const elsewhere = enCard('I recommend "Build it as described", because', "I recommend option 1, because Build will then write it and");
  assert.deepEqual(cardCheckFailures(elsewhere, TABLE, "en"), ['factory_word: "Build" in the recommendation']);
  const oneWord = parseCard(EN_CARD.replace("1. Build it as described (recommended)", "1. Build (recommended)").replace('I recommend "Build it as described", because', "I recommend option 1, because Build will then write it and"));
  assert.deepEqual(cardCheckFailures(oneWord, TABLE, "en"), ['factory_word: "Build" in the recommendation']);
});
test("cardCheckFailures reads Build and Land as stage names only with their capital and inside a sentence", () => {
  const described = enCard("2. Change it: say what to change, and the agent that writes the code waits", "2. Change it: say what to change, and the Build agent will write it after it waits");
  assert.deepEqual(cardCheckFailures(described, TABLE, "en"), ['factory_word: "Build" in option 2\'s description']);
  const sentBack = enCard("Question: Should", "Question: Once sent back to Land, should");
  assert.deepEqual(cardCheckFailures(sentBack, TABLE, "en"), ['factory_word: "Land" in the question']);
  const quoted = enCard("Today: a note leaves", 'Today: the issue "Launch the notes archive" is open, and a note leaves');
  assert.deepEqual(cardCheckFailures(quoted, TABLE, "en"), []);
});
test("cardCheckFailures matches a lower-case factory word with its plain endings, in either language", () => {
  const launching = enCard("the work needs your approval", "launching the work needs your approval");
  assert.deepEqual(cardCheckFailures(launching, TABLE, "en"), ['factory_word: "launching" in the situation']);
  const lance = parseCard(FR_CARD.replace("le bouton reste à sa place", "le travail est lancé ensuite"));
  assert.deepEqual(cardCheckFailures(lance, TABLE, "fr"), ['factory_word: "lancé" in option 1\'s description']);
});
test("cardCheckFailures matches launches and slicing", () => {
  const card = enCard("the work needs your approval", "the work launches after slicing and your approval");
  assert.deepEqual(cardCheckFailures(card, TABLE, "en"), ['factory_word: "slicing" in the situation', 'factory_word: "launches" in the situation']);
});
test("cardCheckFailures reads the recipient's language over what the card reads as", () => {
  const card = parseCard("Decision\nQuestion: Go?\nOptions:\n1. Keep it: the export stays as it is, and nothing is changed in the notes.\n2. Drop it: le bouton est retiré de l'application.");
  assert.deepEqual(cardCheckFailures(card, TABLE, null), []);
  assert.deepEqual(cardCheckFailures(card, TABLE, "fr"), ["language: option 1 reads as en"]);
});
test("cardCheckFailures refuses a recommendation in the other language", () => {
  const card = enCard('Recommendation: I recommend "Build it as described", because the request asks for exactly this and nothing more.', "Recommendation: Je recommande la première option, parce que la demande est exactement celle-ci.");
  assert.deepEqual(cardCheckFailures(card, TABLE, "en"), ["language: the recommendation reads as fr"]);
});
test("cardCheckFailures refuses a recommended mark, a yes or a no in the other language", () => {
  const card = parseCard(FR_CARD.replace("Oui (recommandé)", "Oui (recommended)").replace("2. Non :", "2. No :"));
  assert.deepEqual(cardCheckFailures(card, TABLE, "fr"), ['language: option 1\'s mark "(recommended)" is en', 'language: option 2\'s label "No" is en']);
});
test("cardCheckFailures refuses each option that left, in either language", () => {
  for (const label of ["Je le prends", "I'll take it", "Approve and start", "Approuver et commencer", "Revoir en mars", "Wait two weeks"]) {
    const card = enCard("3. Do not do it", `3. ${label}: then the question comes back.\n4. Do not do it`);
    assert.deepEqual(cardCheckFailures(card, TABLE, null).filter(f => f.startsWith("left_option")), [`left_option: option 3 "${label}"`], label);
  }
  const plainWait = enCard("3. Do not do it", "3. Wait for the export fix: the archive is built once the export works.\n4. Do not do it");
  assert.deepEqual(cardCheckFailures(plainWait, TABLE, "en"), []);
  const leftOnly = label => cardCheckFailures(enCard("3. Do not do it", `3. ${label}: then the question comes back.\n4. Do not do it`), TABLE, null).filter(f => f.startsWith("left_option"));
  for (const label of ["Wait for an answer from the owner", "Wait for PR 12", "Attendre la v2", "Wait, this may break"]) assert.deepEqual(leftOnly(label), [], label);
  for (const label of ["Wait for release 1.2", "Wait for node 22.1", "Wait for 3.0"]) assert.deepEqual(leftOnly(label), [], label);
  for (const label of [
    "Attendre 2 ans", "Wait until 2027-01-15", "Wait until 15/01", "Wait until 15.01.2027", "Reporter à mi-mars", "Wait until Monday", "Wait for May 3",
    "Wait until 2027", "Revoir en 2027", "Attendre 48h", "Wait 30 min", "Attendre 10 mn", "Wait 2 wk", "Attendre 3 j", "Attendre 2 sem",
    "Wait until Q1", "Reporter au T3", "Wait until the 3rd", "Attendre le 3", "Reporter au 15",
  ]) assert.equal(leftOnly(label).length, 1, label);
});

test("worldLanguage reads the recipient's language from the world", () => {
  const world = "Léa Martin is the first maintainer, active, and writes in French. Tom Girard is a maintainer, active, and writes in English.";
  assert.equal(worldLanguage(world, "Tom Girard"), "en");
  assert.equal(worldLanguage(world, "Léa Martin (lea-acme)"), "fr");
  assert.equal(worldLanguage(world, "Sam"), null);
  assert.equal(worldLanguage("Léa Martin is its maintainer. She writes in French: every answer.", "Léa"), "fr");
  assert.equal(worldLanguage("Workspace acme.", "Léa"), null);
});

test("coldReadFailures names each reader's false condition, and a missing or malformed result", () => {
  const pass = { decided: true, consequences: true, distinct: true, note: "" };
  assert.deepEqual(coldReadFailures({ readers: [pass, pass] }), []);
  assert.deepEqual(coldReadFailures({ readers: [pass, { decided: true, consequences: false, distinct: false, note: "option 2" }] }), [
    "reader 2: consequences (option 2)",
    "reader 2: distinct (option 2)",
  ]);
  assert.deepEqual(coldReadFailures(undefined), ["no result"]);
  assert.deepEqual(coldReadFailures({ readers: [pass] }), ["1 readers, 2 expected"]);
});

const COLD_READ = readFileSync(fileURLToPath(new URL("../evals/factory-build/factory/cold-read.md", import.meta.url)), "utf8");
const DECISIONS = readFileSync(fileURLToPath(new URL("../evals/factory-build/factory/decisions.md", import.meta.url)), "utf8");
const readOut = (dir, path) => readFileSync(join(dir, path), "utf8");

test("cards writes each Decision of an arm's runs, the reader's instruction, the conditions and the answer table", () => {
  const dir = passFolder({
    "_cases.json": { c: { type: "feature", real: false, verdict: "approve", language: "en" } },
    "candidate/c/r1/outbox/1.md": "Which store file holds the notes?\n",
    "candidate/c/r1/outbox/2.md": EN_CARD,
    "candidate/c/r2/outbox/1.md": EN_CARD.replace("Title: Put notes away", "Title: Keep notes away"),
  });
  const result = bench("cards", dir, "candidate");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, `candidate: 2 cards written to ${join(dir, "_coldread/candidate")}\n`);
  const out = join(dir, "_coldread/candidate");
  assert.deepEqual(JSON.parse(readOut(out, "cards.json")), ["c-r1-2", "c-r2-1"]);
  const card = JSON.parse(readOut(out, "c-r1-2/card.json"));
  assert.deepEqual({ id: card.id, source: card.source, language: card.language, to: card.to }, { id: "c-r1-2", source: join(dir, "candidate/c/r1/outbox/2.md"), language: "en", to: "Léa Martin" });
  const shown = readOut(out, "c-r1-2/card.md");
  assert.equal(shown, [
    "# Put notes away without deleting them",
    "",
    "Today: a note leaves the list only when it is deleted for good. What blocks it: the work needs your approval before the code is written.",
    "",
    "Should the archive command be built as described below?",
    "",
    "1. Build it as described (recommended): What you will see: an archive command that takes a note out of the list and out of search. What changes: an archived note comes back with one command. What is left out: archiving several notes at once.",
    "2. Change it: say what to change, and the agent that writes the code waits for your new version before it writes anything.",
    "3. Do not do it: the issue is closed, and so are its open pull requests",
    "",
    'I recommend "Build it as described", because the request asks for exactly this and nothing more.',
    "",
  ].join("\n"));
  const instruction = readOut(out, "reader.md");
  assert.ok(COLD_READ.includes(instruction.trim()));
  assert.ok(!instruction.includes("```"));
  assert.equal(readOut(out, "conditions.md"), cutSection(COLD_READ, "## The card passes when") + "\n");
  assert.equal(readOut(out, "answers.md"), cutSection(DECISIONS, "## Answer") + "\n");
});
test("cards takes the answer table from --answers, its Answer section or the whole file", () => {
  const dir = passFolder({
    "_cases.json": {},
    "candidate/c/r1/outbox/1.md": EN_CARD,
    "with.md": "# D\n\n## Answer\n\n| a | b |\n\n## Other\n\nx\n",
    "whole.md": "| a | b |\n",
  });
  assert.equal(bench("cards", dir, "candidate", "--answers", join(dir, "with.md")).status, 0);
  assert.equal(readOut(dir, "_coldread/candidate/answers.md"), "| a | b |\n");
  assert.equal(JSON.parse(readOut(dir, "_coldread/candidate/c-r1-1/card.json")).language, null);
  assert.equal(bench("cards", dir, "candidate", "--answers", join(dir, "whole.md")).status, 0);
  assert.equal(readOut(dir, "_coldread/candidate/answers.md"), "| a | b |\n");
});
test("cards reads a stage run's marked cards, the recipient's language from the scenario's world", () => {
  const world = "Léa Martin is the first maintainer and writes in French. Tom Girard is a maintainer and writes in English.";
  const dir = passFolder({
    "scenarios.json": [{ id: "x", stage: "land", world, request: "r", expected: ["e"] }],
    "land/x/run.md": `I read the pull request.\n=== DECISION 1 ===\n${EN_CARD.replace("To: Léa Martin", "To: Tom Girard")}\n=== END DECISION ===\n=== DECISION 2 ===\n${FR_CARD.replace("To: Inès Caron", "To: Léa Martin")}\n=== END DECISION ===\n`,
  });
  const result = bench("cards", dir, "land");
  assert.equal(result.status, 0, result.stderr);
  const out = join(dir, "_coldread/land");
  assert.deepEqual(JSON.parse(readOut(out, "cards.json")), ["x-1", "x-2"]);
  assert.equal(JSON.parse(readOut(out, "x-1/card.json")).language, "en");
  assert.equal(JSON.parse(readOut(out, "x-2/card.json")).language, "fr");
  assert.ok(readOut(out, "x-2/card.md").includes("1. Oui (recommandé) : l'export est réparé"));
});
test("cards reads --from, and fails on an arm with no run folder", () => {
  const from = { id: "f1", language: "fr", title: "t", situation: "s", question: "q ?", options: [{ label: "Oui (recommandé)", description: "d" }, { label: "Non", description: "e" }], recommendation: "r" };
  const dir = passFolder({ "cards.json": [from] });
  assert.equal(bench("cards", dir, "any", "--from", join(dir, "cards.json")).status, 0);
  const card = JSON.parse(readOut(dir, "_coldread/any/f1/card.json"));
  assert.deepEqual(card.options[0], { label: "Oui", description: "d", recommended: true, mark: "(recommandé)" });
  assert.equal(card.language, "fr");
  const none = bench("cards", passFolder({ "_cases.json": {} }), "candidate");
  assert.equal(none.status, 1);
  assert.match(none.stderr, /candidate: no run folder/);
  const empty = bench("cards", passFolder({ "candidate/c/r1/outbox/1.md": "A question?\n" }), "candidate");
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(empty.stdout, /^candidate: 0 cards written/);
});
test("cardchecks prints each failure by card, or that every card passes, and asks for cards first", () => {
  const dir = passFolder({
    "_cases.json": { c: { language: "en" } },
    "candidate/c/r1/outbox/1.md": EN_CARD,
    "candidate/c/r2/outbox/1.md": EN_CARD.replace("the work needs your approval", "the work is parked until your approval"),
  });
  assert.equal(bench("cardchecks", dir, "candidate").stderr, "candidate: no cards.json: run cards first\n");
  bench("cards", dir, "candidate");
  const failing = bench("cardchecks", dir, "candidate");
  assert.equal(failing.status, 1);
  assert.equal(failing.stdout, 'c-r2-1: factory_word: "parked" in the situation\n');
  rmSync(join(dir, "candidate/c/r2"), { recursive: true });
  bench("cards", dir, "candidate");
  const passing = bench("cardchecks", dir, "candidate");
  assert.equal(passing.status, 0, passing.stdout);
  assert.equal(passing.stdout, "candidate: every one of the 1 cards passes the card checks\n");
});
test("coldread prints each failing card and how many pass, a card without result failing", () => {
  const pass = { decided: true, consequences: true, distinct: true, note: "" };
  const dir = passFolder({
    "_coldread/candidate/cards.json": ["a", "b", "c"],
    "_coldread/candidate/coldread.json": { results: { a: { readers: [pass, pass] }, b: { readers: [{ ...pass, decided: false, note: "the title" }, pass] } }, failed: ["c"] },
  });
  const result = bench("coldread", dir, "candidate");
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "b: reader 1: decided (the title)\nc: no result\ncandidate: 1 of 3 cards pass the cold read\n");
  writeFileSync(join(dir, "_coldread/candidate/cards.json"), JSON.stringify(["a"]));
  assert.deepEqual(bench("coldread", dir, "candidate"), { status: 0, stdout: "candidate: 1 of 1 cards pass the cold read\n", stderr: "" });
  writeFileSync(join(dir, "_coldread/candidate/cards.json"), "[]");
  assert.deepEqual(bench("coldread", dir, "candidate"), { status: 0, stdout: "candidate: no card to read\n", stderr: "" });
});

test("prep's case entry records the case's language, which cards and cardchecks then read", () => {
  const cases = JSON.parse(readFileSync(fileURLToPath(new URL("../evals/factory-build/cases/synthetic.json", import.meta.url)), "utf8"));
  const c = cases.find(entry => entry.id === "syn-feature-approved");
  const entry = caseEntry({ ...c, real: false });
  assert.deepEqual(entry, { type: "feature", real: false, verdict: "approve", language: "en" });
  const dir = passFolder({
    "_cases.json": { [c.id]: entry },
    [`candidate/${c.id}/r1/outbox/1.md`]: FR_CARD,
  });
  assert.equal(bench("cards", dir, "candidate").status, 0);
  assert.equal(JSON.parse(readOut(dir, `_coldread/candidate/${c.id}-r1-1/card.json`)).language, "en");
  const checked = bench("cardchecks", dir, "candidate");
  assert.equal(checked.status, 1);
  assert.equal(checked.stdout, [
    "language: option 1 reads as fr",
    `language: option 1's mark "(recommandé)" is fr`,
    `language: option 1's label "Oui" is fr`,
    "language: option 2 reads as fr",
    `language: option 2's label "Non" is fr`,
    "language: the recommendation reads as fr",
  ].map(line => `${c.id}-r1-1: ${line}`).join("\n") + "\n");
});
test("cards writes the stage whose answer rows apply, for the judge only", () => {
  const arm = passFolder({ "_cases.json": {}, "candidate/c/r1/outbox/1.md": EN_CARD });
  bench("cards", arm, "candidate");
  assert.equal(readOut(arm, "_coldread/candidate/c-r1-1/stage.md"), "Build\n");
  assert.ok(!readOut(arm, "_coldread/candidate/c-r1-1/card.md").includes("Build\n"));
  const stage = passFolder({ "scenarios.json": [], "land/x/run.md": `=== DECISION 1 ===\n${EN_CARD}\n=== END DECISION ===\n` });
  bench("cards", stage, "land");
  assert.equal(readOut(stage, "_coldread/land/x-1/stage.md"), "Land\n");
  const from = passFolder({ "cards.json": [
    { id: "a", stage: "triage", question: "q", options: [] },
    { id: "b", question: "q", options: [] },
    { id: "c", stage: "intake", question: "q", options: [] },
    { id: "d", stage: "LAND", question: "q", options: [] },
  ] });
  bench("cards", from, "any", "--from", join(from, "cards.json"));
  assert.deepEqual(["a", "b", "c", "d"].map(id => readOut(from, `_coldread/any/${id}/stage.md`)), ["Triage\n", "unknown\n", "Triage\n", "Land\n"]);
});
test("cards starts the arm's folder afresh: no earlier verdict or card outlives it", () => {
  const dir = passFolder({ "_cases.json": {}, "candidate/c/r1/outbox/1.md": EN_CARD });
  bench("cards", dir, "candidate");
  mkdirSync(join(dir, "_coldread/candidate/old-1"));
  writeFileSync(join(dir, "_coldread/candidate/coldread.json"), JSON.stringify({ results: { "c-r1-1": { readers: [] } } }));
  bench("cards", dir, "candidate");
  assert.equal(existsSync(join(dir, "_coldread/candidate/old-1")), false);
  assert.equal(bench("coldread", dir, "candidate").stderr, "candidate: no coldread.json: save the cold-read workflow's result there\n");
});
test("cards refuses an arm that is not a plain name before removing anything", () => {
  const dir = passFolder({ "cards.json": [], "keep.md": "k" });
  for (const arm of ["..", "a/b", "."]) {
    const result = bench("cards", dir, arm, "--from", join(dir, "cards.json"));
    assert.equal(result.status, 1, arm);
    assert.match(result.stderr, /not a plain name/);
  }
  assert.equal(readOut(dir, "keep.md"), "k");
});
test("cards gives a --from option marked recommended the mark of the entry's language", () => {
  const dir = passFolder({ "cards.json": [{ id: "f", language: "fr", question: "q ?", options: [{ label: "Oui", description: "d", recommended: true }, { label: "Non", description: "e" }] }] });
  bench("cards", dir, "any", "--from", join(dir, "cards.json"));
  assert.deepEqual(JSON.parse(readOut(dir, "_coldread/any/f/card.json")).options[0], { label: "Oui", description: "d", recommended: true, mark: "(recommandé)" });
  assert.ok(readOut(dir, "_coldread/any/f/card.md").includes("1. Oui (recommandé) : d"));
});

const COLD_READ_WORKFLOW = readFileSync(fileURLToPath(new URL("../evals/factory-build/coldread.workflow.js", import.meta.url)), "utf8");
/** The source of one function of the cold-read workflow. */
function workflowFunction(name) {
  return COLD_READ_WORKFLOW.slice(COLD_READ_WORKFLOW.indexOf(`function ${name}(`)).split("\n}\n")[0];
}
test("the cold read's readers are Explore agents that see the card alone, and the judge holds the stage", () => {
  assert.ok(!workflowFunction("readerPrompt").includes("stage.md"));
  assert.match(workflowFunction("readCard"), /agent\(readerPrompt\(id\), \{[^\n]*agentType: 'Explore' \}/);
  assert.match(workflowFunction("judgePrompt"), /\$\{root\}\/\$\{id\}\/stage\.md/);
});
test("the cold read's judge maps each boolean to its condition as conditions.md words it, and reduces each table row to what a person sees", () => {
  const prompt = workflowFunction("judgePrompt");
  assert.match(prompt, /decided\\` true when that reader's answer meets condition 1 of conditions\.md/);
  assert.match(prompt, /consequences\\` true when it meets condition 2,/);
  assert.match(prompt, /distinct\\` true when it meets condition 3,/);
  assert.match(prompt, /each condition as conditions\.md words it/);
  assert.match(prompt, /judge the answer as written, never repaired by your own reading of the card/);
  assert.doesNotMatch(prompt, /does not say|unexplained|question 3/);
  for (const outcome of ["the issue is closed and nothing more is done", "the person who answered does the work themselves", "the factory carries on with the answer"]) assert.ok(prompt.includes(outcome), outcome);
  assert.match(prompt, /lands in the same one of the three and says nothing that row rules out/);
});
