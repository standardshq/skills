// Prompts and scoring of the bench. No model is called from this file: agents.mjs
// prepares what the writer and judge agents read, and scores what they wrote.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFiles, runChecks } from './checks.mjs';

export const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..');

const read = path => readFileSync(path, 'utf8');
const readJson = path => JSON.parse(read(path));

export function loadCases() {
  const cases = readJson(join(HERE, 'cases', 'synthetic.json'));
  const realIndex = join(HERE, 'cases', 'real', '_cases.json');
  if (existsSync(realIndex)) cases.push(...readJson(realIndex));
  return cases.map(c => ({ ...c, tags: [c.kind], prompt: c.id }));
}

/**
 * A variant is a frozen guide: guides/<variant>.md. A control flow runs as variant
 * `baseline` with GUIDE set to the guide it measures; `none` is the no-guide control.
 */
export function guideFor(variant) {
  const guide = process.env.GUIDE ?? variant;
  return guide === 'none' ? '' : read(join(HERE, 'guides', `${guide}.md`));
}

const TASK = `Write one skill for the Standards catalog, in the Agent Skills format.

Answer with the files of the skill and nothing else, each one introduced by a line
\`=== FILE: <path> ===\`, starting with \`=== FILE: SKILL.md ===\`. SKILL.md opens with its
YAML frontmatter. Add sibling files only when the skill needs them.`;

export function userMessage(input) {
  const index = read(join(REPO, 'index.json'));
  const request = input.kind === 'transpose'
    ? `Turn this workspace skill into a catalog skill.\n\n<source_skill>\n${read(join(HERE, 'cases', 'real', input.source))}\n</source_skill>`
    : `Write the skill this person asks for.\n\n<request>\n${input.brief}\n</request>`;
  return `${TASK}\n\n${request}\n\n<catalog_index>\n${index}\n</catalog_index>`;
}

export function systemFor(variant) {
  const guide = guideFor(variant);
  return guide
    ? `You write skills for agents. Follow this guide.\n\n<guide>\n${guide}\n</guide>`
    : 'You write skills for agents.';
}

export const JUDGE_SYSTEM = `You grade a skill written for an AI agent against a house style and a list of
facts it has to keep. Judge only what the text shows. For every item answer "yes", "no", or
"na" where the rule says na is allowed, with a short quote from the skill that justifies the
verdict (an empty quote when the verdict rests on an absence). Answer with one JSON object and
nothing else: {"style": {"<rule id>": {"verdict": "...", "quote": "..."}}, "facts": [{"index":
<n>, "verdict": "yes" | "no", "quote": "..."}]}.`;

export function parseJudge(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('judge returned no JSON object');
  return JSON.parse(text.slice(start, end + 1));
}

/** The rules and facts the judge grades one case against. `facts` may be empty. */
export function judgeRules(facts) {
  const rubric = readJson(join(HERE, 'rubric.json'));
  return [
    `<style_rules>\n${rubric.map(r => `${r.id}: ${r.rule}`).join('\n')}\n</style_rules>`,
    `<facts>\n${facts.map((fact, i) => `${i}: ${fact}`).join('\n')}\n</facts>`,
  ].join('\n\n');
}

/** The judge's user message for one written skill. */
export function judgeMessage(input, output) {
  const skill = Object.entries(parseFiles(output)).map(([path, content]) => `=== FILE: ${path} ===\n${content}`).join('\n\n');
  return `<skill>\n${skill}\n</skill>\n\n${judgeRules(input.kept_facts)}`;
}

/** Grade one written skill from its text and the judge's verdicts. */
export function score(input, output, verdicts) {
  const mechanical = runChecks(parseFiles(output), input.client_tokens);
  const rubric = readJson(join(HERE, 'rubric.json'));
  const style = rubric.map(r => verdicts.style?.[r.id]?.verdict).filter(v => v === 'yes' || v === 'no');
  const facts = input.kept_facts.map((_, i) => verdicts.facts?.find(f => f.index === i)?.verdict === 'yes');
  const styleScore = style.length ? style.filter(v => v === 'yes').length / style.length : 0;
  // A case with no facts (grading an existing skill as it is) has no fidelity score.
  const fidelity = facts.length ? facts.filter(Boolean).length / facts.length : null;
  const parts = [mechanical.score, styleScore, ...(fidelity === null ? [] : [fidelity])];
  return {
    grade: {
      score: parts.reduce((sum, part) => sum + part, 0) / parts.length,
      mechanical: mechanical.score,
      style: styleScore,
      fidelity,
    },
    explanation: {
      mechanical: JSON.stringify(mechanical.failed),
      style: JSON.stringify(verdicts.style),
      fidelity: JSON.stringify(verdicts.facts),
    },
  };
}

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
// Sample variance (n - 1). One value has no spread to estimate: its variance counts as 0,
// so a side measured once adds nothing to `se` and the other side alone sets the margin.
const sampleVariance = values => (values.length < 2 ? 0 : values.reduce((sum, value) => sum + (value - mean(values)) ** 2, 0) / (values.length - 1));

/**
 * Whether a candidate skill matches the house style of the skills it replaces. Each array
 * holds one mean score per repetition. `se` is the standard error of the difference of the
 * two means; the candidate passes when its mean is no lower than the replaced mean minus `se`.
 */
export function houseParity(candidate, replaced) {
  const se = Math.sqrt(sampleVariance(candidate) / candidate.length + sampleVariance(replaced) / replaced.length);
  return { candidate: mean(candidate), replaced: mean(replaced), se, pass: mean(candidate) >= mean(replaced) - se };
}

/**
 * The mean `grade.score` of each repetition of a root, from `{ [repetition folder]: rows }`.
 * A root with no repetition, a repetition with no row, a row without a numeric score, or
 * repetitions that do not hold the same case ids (the first one is the reference) throws.
 */
export function repetitionMeans(rowsByRepetition) {
  const reps = Object.entries(rowsByRepetition);
  if (reps.length === 0) throw new Error('no repetition folder');
  const idsOf = rows => new Set(rows.map(row => row.prompt_id));
  const [[firstName, firstRows]] = reps;
  for (const [name, rows] of reps.slice(1)) {
    const ids = idsOf(rows), reference = idsOf(firstRows);
    const missing = [...reference].filter(id => !ids.has(id)), extra = [...ids].filter(id => !reference.has(id));
    if (missing.length || extra.length) throw new Error(`${name} does not hold the cases of ${firstName}: missing ${missing.join(',') || '-'}, extra ${extra.join(',') || '-'}`);
  }
  return reps.map(([name, rows]) => {
    if (rows.length === 0) throw new Error(`${name}: no row in results.jsonl`);
    const bad = rows.find(row => typeof row.grade?.score !== 'number' || Number.isNaN(row.grade.score));
    if (bad) throw new Error(`${name}: no numeric grade.score on ${bad.prompt_id ?? 'a row'}`);
    return mean(rows.map(row => row.grade.score));
  });
}
