import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { houseParity, repetitionMeans } from "../evals/writing-skills/prompts.mjs";

test("houseParity passes within one standard error of the difference and fails below it", () => {
  assert.equal(houseParity([0.80, 0.82, 0.81], [0.80, 0.80, 0.80]).pass, true);
  assert.equal(houseParity([0.60, 0.62, 0.61], [0.80, 0.80, 0.80]).pass, false);
  assert.equal(houseParity([0.79, 0.80, 0.81], [0.80, 0.82, 0.84]).se.toFixed(4), "0.0129");
});

test("houseParity of one repetition a side counts its variance as zero and compares the means strictly", () => {
  const same = houseParity([0.8], [0.8]);
  assert.deepEqual([same.se, same.pass], [0, true]);
  assert.equal(houseParity([0.79], [0.8]).pass, false);
  // The side measured three times alone sets the margin: sqrt(0.0004 / 3).
  assert.equal(houseParity([0.78], [0.78, 0.80, 0.82]).se.toFixed(4), "0.0115");
});

test("repetitionMeans takes the mean score of each repetition and refuses what it cannot read", () => {
  const row = (score) => ({ prompt_id: "x", grade: { score } });
  assert.deepEqual(repetitionMeans({ r1: [row(0.5), row(0.7)], r2: [row(1)] }), [0.6, 1]);
  assert.throws(() => repetitionMeans({}), /no repetition/);
  assert.throws(() => repetitionMeans({ r1: [] }), /r1: no row/);
  assert.throws(() => repetitionMeans({ r1: [row(0.5), { prompt_id: "y", grade: { score: null } }] }), /r1: no numeric grade\.score on y/);
});

const AGENTS = fileURLToPath(new URL("../evals/writing-skills/agents.mjs", import.meta.url));

/** A root holding one repetition folder per list of scores. */
function rootOf(scores) {
  const root = mkdtempSync(join(tmpdir(), "compare-"));
  scores.forEach((list, i) => {
    mkdirSync(join(root, `r${i + 1}`));
    writeFileSync(join(root, `r${i + 1}`, "results.jsonl"), list.map((score) => JSON.stringify({ prompt_id: "a", grade: { score } })).join("\n") + "\n");
  });
  return root;
}

test("compare exits 0 on parity, 1 below it and 1 on a root with no repetition folder", () => {
  const replaced = rootOf([[0.8], [0.8], [0.8]]);
  const run = (candidate) => spawnSync("node", [AGENTS, "compare", candidate, replaced], { encoding: "utf8" });
  assert.equal(run(rootOf([[0.81], [0.8], [0.82]])).status, 0);
  assert.equal(run(rootOf([[0.5], [0.52], [0.51]])).status, 1);
  const empty = run(mkdtempSync(join(tmpdir(), "compare-")));
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /no repetition folder/);
});

test("proof grades a.md+b.md as one case named after the folder and the second file", () => {
  const skill = mkdtempSync(join(tmpdir(), "proof-src-"));
  mkdirSync(join(skill, "factory"));
  writeFileSync(join(skill, "factory", "SKILL.md"), "---\nname: factory\n---\nRoute.");
  writeFileSync(join(skill, "factory", "intake.md"), "Turn messages into issues.\n");
  const out = join(mkdtempSync(join(tmpdir(), "proof-out-")), "r1");
  execFileSync("node", [AGENTS, "proof", out, `${join(skill, "factory", "SKILL.md")}+${join(skill, "factory", "intake.md")}`]);
  assert.equal(readFileSync(join(out, "factory-intake", "answer.md"), "utf8"),
    "=== FILE: SKILL.md ===\n---\nname: factory\n---\nRoute.\n=== FILE: intake.md ===\nTurn messages into issues.\n");
});
