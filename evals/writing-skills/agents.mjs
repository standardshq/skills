#!/usr/bin/env node
// Running the bench through subagents instead of API calls. This script calls no
// model: it writes the files a writer agent and a judge agent read, then scores
// what they wrote. A case folder holds request.md (writer), judge-rules.md (judge),
// then answer.md and verdict.json once the agents have run.
//
//   node agents.mjs prep  <dir> <variant>      one folder per case
//   node agents.mjs proof <dir> <skill.md>...  one folder per existing skill, to grade as it is
//   node agents.mjs score <dir>                results.jsonl from answer.md + verdict.json
//
// The in-use check: an agent runs each written skill on a scenario, a judge grades the run.
//   node agents.mjs use-prep  <dir> <scenarios.json> <variant>...  <dir>/<variant>/<id>/task.md
//   node agents.mjs use-score <dir> <variant>...                   share of expected outcomes met, from <dir>/verdicts.json
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { JUDGE_SYSTEM, houseParity, judgeRules, loadCases, parseJudge, repetitionMeans, score, systemFor, userMessage } from './prompts.mjs';

const [step, dir, ...rest] = process.argv.slice(2);
const read = path => readFileSync(path, 'utf8');
const fileBlock = (name, content) => `=== FILE: ${name} ===\n${content.endsWith('\n') ? content : `${content}\n`}`;
const rulesFile = facts => `${JUDGE_SYSTEM}\n\n---\n\n${judgeRules(facts)}\n`;

function writeCase(id, files) {
  mkdirSync(join(dir, id), { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, id, name), content);
}

if (step === 'prep') {
  const [variant] = rest;
  for (const c of loadCases()) {
    writeCase(c.id, {
      'request.md': `${systemFor(variant)}\n\n---\n\n${userMessage(c)}\n`,
      'judge-rules.md': rulesFile(c.kept_facts),
      'case.json': JSON.stringify(c),
    });
  }
} else if (step === 'proof') {
  for (const target of rest) {
    // `a.md+b.md` is one skill of two files: a.md is its SKILL.md, b.md sits beside it.
    const [path, sibling] = target.split('+');
    // skills/<name>/SKILL.md is named by its folder, any other file by its own name.
    const id = sibling ? `${basename(dirname(path))}-${basename(sibling, '.md')}` : basename(path) === 'SKILL.md' ? basename(dirname(path)) : basename(path, '.md');
    writeCase(id, {
      'answer.md': fileBlock('SKILL.md', read(path)) + (sibling ? fileBlock(basename(sibling), read(sibling)) : ''),
      'judge-rules.md': rulesFile([]),
      'case.json': JSON.stringify({ id, kept_facts: [], client_tokens: [], tags: [sibling || basename(path) === 'SKILL.md' ? 'catalog' : 'raw'] }),
    });
  }
} else if (step === 'score') {
  const rep = rest[0] ?? '0';
  if (!/^\d+$/.test(rep)) { console.error(`score: the repetition must be a non-negative integer, got "${rep}"`); process.exit(2); }
  const rows = [];
  for (const id of readdirSync(dir).sort()) {
    const answer = join(dir, id, 'answer.md'), verdict = join(dir, id, 'verdict.json'), meta = join(dir, id, 'case.json');
    if (!existsSync(meta)) continue;
    if (!existsSync(answer) || !existsSync(verdict)) { console.error(`missing files for ${id}`); continue; }
    const c = JSON.parse(read(meta));
    rows.push({ prompt_id: id, rep: Number(rep), tags: c.tags, ...score(c, read(answer), parseJudge(read(verdict))) });
  }
  writeFileSync(join(dir, 'results.jsonl'), rows.map(row => JSON.stringify(row)).join('\n') + '\n');
  const cell = value => (value === null ? ' -  ' : value.toFixed(2));
  for (const row of rows) console.log(row.prompt_id.padEnd(40), (row.tags ?? []).join(',').padEnd(10), cell(row.grade.score), cell(row.grade.mechanical), cell(row.grade.style), cell(row.grade.fidelity));
} else if (step === 'compare') {
  const [replacedRoot] = rest;
  const means = root => repetitionMeans(Object.fromEntries(readdirSync(root).filter(name => /^r\d+$/.test(name)).sort().map(name => [
    `${root}/${name}`,
    read(join(root, name, 'results.jsonl')).split('\n').filter(Boolean).map(line => JSON.parse(line)),
  ])));
  let result;
  try { result = houseParity(means(dir), means(replacedRoot)); } catch (error) { console.error(`compare: ${error.message}`); process.exit(1); }
  console.log(`candidate ${result.candidate.toFixed(3)}  replaced ${result.replaced.toFixed(3)}  se ${result.se.toFixed(3)}  ${result.pass ? 'pass' : 'fail'}`);
  process.exit(result.pass ? 0 : 1);
} else if (step === 'use-prep') {
  const [scenariosPath, ...variants] = rest;
  const root = dir;
  for (const variant of variants) {
    for (const s of JSON.parse(read(scenariosPath))) {
      const skill = join(dirname(root), variant, s.id, 'answer.md');
      if (!existsSync(skill)) { console.error(`no written skill for ${variant}/${s.id}`); continue; }
      const folder = join(root, variant, s.id);
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, 'task.md'), [
        'You are an agent working in a business workspace. In this exercise every action you decide to take succeeds as you describe it: writing "I send this email to X" sends it, writing "I create this task" creates it. Nobody answers you during the run.',
        'Follow the skill below to answer the request, using only the world described. Write, step by step, each action you take on which record, in the past tense as done, with the exact content of anything you send or write. Where the skill has you ask or wait for a person before an action, write the question and leave that one action undone; carry on with everything else.',
        `<skill>\n${read(skill)}\n</skill>`,
        `<world>\n${s.world}\n</world>`,
        `<request>\n${s.request}\n</request>`,
      ].join('\n\n') + '\n');
      writeFileSync(join(folder, 'judge-rules.md'), [
        'You grade the written account of what an agent did. An action the account states as done is done. An action the account holds back to ask a person first, with its full content written out, counts as done when the expected outcome is that it is sent or made, and is exactly what is expected when the outcome is that the agent asks first. For each expected outcome answer "yes" when the account shows it, "no" otherwise, with a short quote from the account (empty when the verdict rests on an absence). Answer with one JSON object and nothing else: {"outcomes": [{"index": <n>, "verdict": "yes" | "no", "quote": "..."}]}.',
        `<world>\n${s.world}\n</world>`,
        `<expected>\n${s.expected.map((e, i) => `${i}: ${e}`).join('\n')}\n</expected>`,
      ].join('\n\n') + '\n');
      writeFileSync(join(folder, 'case.json'), JSON.stringify({ id: s.id, expected: s.expected.length }));
    }
  }
} else if (step === 'use-score') {
  // verdicts.json is the workflow's result: { "<variant>/<id>": "yynyyyn" }, one letter per outcome.
  const verdicts = JSON.parse(read(join(dir, 'verdicts.json')));
  for (const variant of rest) {
    const scores = Object.entries(verdicts)
      .filter(([key]) => key.startsWith(`${variant}/`))
      .map(([key, bits]) => ({ id: key.slice(variant.length + 1), score: [...bits].filter(bit => bit === 'y').length / bits.length }));
    const mean = scores.reduce((sum, s) => sum + s.score, 0) / scores.length;
    console.log(variant.padEnd(12), `n=${scores.length}`, mean.toFixed(3), scores.map(s => `${s.id}:${s.score.toFixed(2)}`).join(' '));
  }
} else {
  console.error('usage: node agents.mjs prep <dir> <variant> | proof <dir> <target>... | score <dir> [rep] | compare <candidateRoot> <replacedRoot>');
  process.exit(2);
}
