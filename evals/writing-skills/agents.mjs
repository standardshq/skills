#!/usr/bin/env node
// Running the bench through subagents instead of API calls. This script calls no
// model: it writes the files a writer agent and a judge agent read, then scores
// what they wrote. A case folder holds request.md (writer), judge-rules.md (judge),
// then answer.md and verdict.json once the agents have run.
//
//   node agents.mjs prep  <dir> <variant>      one folder per case
//   node agents.mjs proof <dir> <skill.md>...  one folder per existing skill, to grade as it is
//   node agents.mjs score <dir>                results.jsonl from answer.md + verdict.json
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { JUDGE_SYSTEM, judgeRules, loadCases, parseJudge, score, systemFor, userMessage } from './prompts.mjs';

const [step, dir, ...rest] = process.argv.slice(2);
const read = path => readFileSync(path, 'utf8');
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
  for (const path of rest) {
    // skills/<name>/SKILL.md is named by its folder, any other file by its own name.
    const id = basename(path) === 'SKILL.md' ? basename(dirname(path)) : basename(path, '.md');
    writeCase(id, {
      'answer.md': `=== FILE: SKILL.md ===\n${read(path)}`,
      'judge-rules.md': rulesFile([]),
      'case.json': JSON.stringify({ id, kept_facts: [], client_tokens: [], tags: [basename(path) === 'SKILL.md' ? 'catalog' : 'raw'] }),
    });
  }
} else if (step === 'score') {
  const rows = [];
  for (const id of readdirSync(dir).sort()) {
    const answer = join(dir, id, 'answer.md'), verdict = join(dir, id, 'verdict.json'), meta = join(dir, id, 'case.json');
    if (!existsSync(meta)) continue;
    if (!existsSync(answer) || !existsSync(verdict)) { console.error(`missing files for ${id}`); continue; }
    const c = JSON.parse(read(meta));
    rows.push({ prompt_id: id, rep: 0, tags: c.tags, ...score(c, read(answer), parseJudge(read(verdict))) });
  }
  writeFileSync(join(dir, 'results.jsonl'), rows.map(row => JSON.stringify(row)).join('\n') + '\n');
  const cell = value => (value === null ? ' -  ' : value.toFixed(2));
  for (const row of rows) console.log(row.prompt_id.padEnd(40), (row.tags ?? []).join(',').padEnd(10), cell(row.grade.score), cell(row.grade.mechanical), cell(row.grade.style), cell(row.grade.fidelity));
} else {
  console.error('usage: node agents.mjs prep <dir> <variant> | proof <dir> <skill.md>... | score <dir>');
  process.exit(2);
}
