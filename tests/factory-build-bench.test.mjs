import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  cutSection, planChecks, decisionGate, controlIsRed, parity,
  assignSides, cutDecision, runEvents, planPasses, pairOutcomes, factShares, factTolerance,
  normalizeSide, checkout, copyTree,
} from "../evals/factory-build/bench.mjs";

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
  const tolerance = factTolerance({ "reference/a/r1": "yyyyyyy", "reference/a/r2": "yyyyyyy", "reference/a/r3": "yyyyyyy" }, "reference", new Set(["a"]));
  assert.equal(tolerance, 1 / 7 / 3);
  const one = parity({ pairs, candidateFidelity: [1, 1, 6 / 7], referenceFidelity: [1, 1, 1], candidateChecks: [true], tolerance });
  assert.equal(one.pass, true);
  const two = parity({ pairs, candidateFidelity: [1, 6 / 7, 6 / 7], referenceFidelity: [1, 1, 1], candidateChecks: [true], tolerance });
  assert.deepEqual(two.reasons, ["fidelity"]);
});

test("factTolerance is zero with no run", () => {
  assert.equal(factTolerance({}, "reference", new Set(["a"])), 0);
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
