import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runChecks } from "../evals/writing-skills/checks.mjs";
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

const SKILL = "---\nname: filing-notes\ndescription: Files notes. You can use it.\n---\n# Filing notes\n\nDon't file twice — ever!\n\n## Steps\n\nPut the note in the folder.\n";

test("runChecks grades a one-file answer exactly as before the second file was graded", () => {
  const { failed, score } = runChecks({ "SKILL.md": SKILL }, ["Acme"]);
  assert.deepEqual(Object.keys(failed), ["description_use_when", "description_triggers_early", "typography", "done_when"]);
  assert.equal(score, 14 / 18);
});

test("runChecks runs the body checks on every file and counts them in the score", () => {
  const stage = "# Intake\n\nTurn messages into issues.\n\n*Done when* each message is an issue.\n";
  const clean = runChecks({ "SKILL.md": SKILL, "intake.md": stage });
  assert.equal(Object.keys(clean.failed).some((id) => id.includes("@")), false);
  assert.equal(clean.score, (27 - 4) / 27);
  const broken = runChecks({ "SKILL.md": SKILL, "intake.md": `${stage}\n${"word ".repeat(30)}\n` });
  assert.match(broken.failed["wrap_100@intake.md"], /over 100 columns/);
  assert.ok(broken.score < clean.score);
});

test("compare refuses repetitions that do not hold the same cases", () => {
  const row = (prompt_id) => ({ prompt_id, grade: { score: 0.8 } });
  assert.throws(() => repetitionMeans({ r1: [row("a"), row("b")], r2: [row("a")] }), /r2 does not hold the cases of r1: missing b, extra -/);
  assert.throws(() => repetitionMeans({ r1: [row("a")], r2: [row("a"), row("c")] }), /extra c/);
});

test("score refuses a repetition that is not a non-negative integer", () => {
  const dir = mkdtempSync(join(tmpdir(), "score-"));
  for (const rep of ["abc", "-1", "1.5"]) {
    const run = spawnSync("node", [AGENTS, "score", dir, rep], { encoding: "utf8" });
    assert.equal(run.status, 2);
    assert.match(run.stderr, /non-negative integer/);
  }
});
