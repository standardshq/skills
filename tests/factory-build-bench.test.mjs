import assert from "node:assert/strict";
import { test } from "node:test";
import { cutSection, planChecks, decisionGate, controlIsRed, parity } from "../evals/factory-build/bench.mjs";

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

