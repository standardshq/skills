import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  cutSection, planChecks, decisionGate, controlIsRed, parity,
  assignSides, cutDecision, runEvents, planPasses, pairOutcomes, factShares, factTolerance, factChainErrors,
  normalizeSide, checkout, copyTree, parseCases, stageScenarios, stageGateFailures,
} from "../evals/factory-build/bench.mjs";

const BENCH = fileURLToPath(new URL("../evals/factory-build/bench.mjs", import.meta.url));
/** Runs the bench CLI and returns its exit status and output. */
function bench(...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [BENCH, ...args], { encoding: "utf8" });
  return { status, stdout, stderr };
}
/** A pass folder in a temporary directory, from relative paths to a string or a JSON value. */
function passFolder(files) {
  const dir = mkdtempSync(join(tmpdir(), "bench-pass-"));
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
  const source = mkdtempSync(join(tmpdir(), "bench-source-"));
  sh(source, "init", "--quiet");
  sh(source, "commit", "--quiet", "--allow-empty", "-m", "root");
  const root = sh(source, "rev-parse", "HEAD");
  sh(source, "commit", "--quiet", "--allow-empty", "-m", "A");
  const pin = sh(source, "rev-parse", "HEAD");
  sh(source, "commit", "--quiet", "--allow-empty", "-m", "B");
  const after = sh(source, "rev-parse", "HEAD");
  sh(source, "tag", "v1");
  const target = join(mkdtempSync(join(tmpdir(), "bench-target-")), "repo");
  assert.equal(checkout({ path: source, commit: pin }, target), pin);
  assert.deepEqual(sh(target, "log", "--all", "--reflog", "--format=%H").split("\n"), [pin, root]);
  assert.equal(sh(target, "tag"), "");
  assert.equal(sh(target, "remote"), "");
  assert.throws(() => execFileSync("git", ["-C", target, "cat-file", "-e", after], { stdio: "ignore" }));
});

test("checkout of a real case works from a shallow source", () => {
  const full = mkdtempSync(join(tmpdir(), "bench-full-"));
  sh(full, "init", "--quiet");
  sh(full, "commit", "--quiet", "--allow-empty", "-m", "root");
  sh(full, "commit", "--quiet", "--allow-empty", "-m", "A");
  const pin = sh(full, "rev-parse", "HEAD");
  const source = join(mkdtempSync(join(tmpdir(), "bench-shallow-")), "source");
  execFileSync("git", ["clone", "--quiet", "--depth", "1", `file://${full}`, source]);
  sh(source, "commit", "--quiet", "--allow-empty", "-m", "B");
  const after = sh(source, "rev-parse", "HEAD");
  sh(source, "tag", "v1");
  const target = join(mkdtempSync(join(tmpdir(), "bench-target-")), "repo");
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
  const source = mkdtempSync(join(tmpdir(), "bench-link-"));
  sh(source, "init", "--quiet");
  writeFileSync(join(source, "target.txt"), "t\n");
  symlinkSync("target.txt", join(source, "link.txt"));
  sh(source, "add", "--all");
  sh(source, "commit", "--quiet", "-m", "link");
  const scratch = mkdtempSync(join(tmpdir(), "bench-scratch-"));
  checkout({ path: source, commit: sh(source, "rev-parse", "HEAD") }, join(scratch, "repo"));
  const run = join(mkdtempSync(join(tmpdir(), "bench-run-")), "repo");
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
  const cases = parseCases(readFileSync(fileURLToPath(new URL("../skills/factory/evals/cases.md", import.meta.url)), "utf8"));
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
