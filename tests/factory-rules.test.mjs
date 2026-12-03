import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRules, checkPointers, readingLoad } from "../evals/factory-rules/check.mjs";

const rule = { id: "judge-not-author", file: "land.md", phrase: "a judge that did not write it" };
test("checkRules is silent when the phrase is in its file, and names the rule otherwise", () => {
  assert.deepEqual(checkRules([rule], () => "Land judges with a judge that did not write it."), []);
  assert.deepEqual(checkRules([rule], () => "Land judges."), ["judge-not-author: phrase absent from land.md"]);
  assert.deepEqual(checkRules([rule], () => null), ["judge-not-author: land.md does not exist"]);
});
test("checkPointers refuses a replaced skill's name and a sibling file that is not there", () => {
  assert.deepEqual(checkPointers({ "SKILL.md": "Read `intake.md`.", "intake.md": "x" }), []);
  assert.deepEqual(checkPointers({ "SKILL.md": "Read `AGENTS.md` and `CLAUDE.md`." }), []);
  assert.deepEqual(checkPointers({ "intake.md": "Back to `SKILL.md`." }), ["intake.md: points at SKILL.md, which does not exist"]);
  assert.deepEqual(checkPointers({ "SKILL.md": "We implement it with a pr, then run `gh pr merge` and tdd." }), []);
  assert.deepEqual(checkPointers({ "SKILL.md": "As `working-on-issues` says, read `gone.md`." }),
    ["SKILL.md: names the replaced skill working-on-issues", "SKILL.md: points at gone.md, which does not exist"]);
});
test("readingLoad refuses a stage that reads as much as before", () => {
  const lines = n => Array(n).fill("x").join("\n");
  const ok = { "SKILL.md": lines(300), "intake.md": lines(200), "triage.md": lines(200), "build.md": lines(200), "land.md": lines(420), "watch.md": lines(200) };
  assert.deepEqual(readingLoad(ok), []);
  assert.deepEqual(readingLoad({ ...ok, "build.md": lines(345) }), ["build: 645 lines, budget below 645"]);
});
