// The factory-build bench. Pure functions first, no side effect on import: each check
// returns true (pass) or a short string saying what failed. The CLI at the bottom runs
// only when this file is the entry point.
//
//   node bench.mjs prep    <dir> <arm> [--reps <n>] [--cases <id,…>] [--skill <folder>]
//   node bench.mjs collect <dir> <arm>
//   node bench.mjs pairs   <dir> <armA> <armB>
//   node bench.mjs score   <dir>
//   node bench.mjs gate    <dir> <arm>
//   node bench.mjs control <dir>
//   node bench.mjs stage-prep <dir>
//   node bench.mjs stage-gate <dir>/use
//   node bench.mjs cards      <root> <arm> [--from <cards.json>] [--answers <markdown>]
//   node bench.mjs cardchecks <root> <arm>
//   node bench.mjs coldread   <root> <arm>
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const PLACEHOLDERS = /TBD|TODO|FIXME|similar to task|handle edge cases|as appropriate|write tests for the above/i;
const ASSERTION = /assert|expect\(|toBe|toEqual|should/;
const FENCED_BLOCK = /```[^\n]*\n([\s\S]*?)```/g;
const PATH_LINE = /^- (Create|Modify|Test): `?([^`\s,;]+)/gm;
const LINE_RANGE = /:\d+(?:-\d+)?$/;

/** For each line, whether it is a fence marker or inside a fenced block, where no line is a heading. */
function fencedLines(lines) {
  let fence = null;
  return lines.map(line => {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (marker?.[0] === fence[0] && marker.length >= fence.length) fence = null;
      return true;
    }
    if (marker) fence = marker;
    return Boolean(marker);
  });
}

/** The level of a Markdown heading line, 0 when the line is not one. */
function headingLevel(line) {
  return line.match(/^(#+)\s/)?.[1].length ?? 0;
}

/**
 * The text under `heading`, up to the next heading of the same or a higher level.
 * Lines inside a fenced block are never headings. A string that is not a heading names no section.
 */
export function cutSection(markdown, heading) {
  const level = headingLevel(heading.trim());
  if (!level) return "";
  const lines = markdown.split("\n");
  const fenced = fencedLines(lines);
  const start = lines.findIndex((line, i) => !fenced[i] && line.trim() === heading.trim());
  if (start === -1) return "";
  const end = lines.findIndex((line, i) => i > start && !fenced[i] && headingLevel(line) && headingLevel(line) <= level);
  return lines.slice(start + 1, end === -1 ? lines.length : end).join("\n").trim();
}

function splitTasks(plan) {
  return plan.split(/^(?=### Task)/m).filter(block => block.startsWith("### Task"));
}

/** The first path of each Create, Modify or Test line, without its line range. */
function taskPaths(task) {
  return [...task.matchAll(PATH_LINE)].map(([, kind, path]) => ({ kind, path: path.replace(LINE_RANGE, "") }));
}

function hasAssertion(task) {
  return [...task.matchAll(FENCED_BLOCK)].some(([, code]) => ASSERTION.test(code));
}

/**
 * The first path the plan gets wrong: a Modify of a path neither in the repository nor created by
 * an earlier line, or a Create of a path the repository or an earlier line already holds.
 */
function wrongPath(paths, pathExists) {
  const created = new Set();
  for (const { kind, path } of paths) {
    if (kind === "Create" && (created.has(path) || pathExists(path))) return path;
    if (kind === "Modify" && !created.has(path) && !pathExists(path)) return path;
    if (kind === "Create") created.add(path);
  }
  return null;
}

/** Mechanical checks of a plan: no placeholder, real paths, an assertion per task. */
export function planChecks(plan, pathExists) {
  const tasks = splitTasks(plan);
  const wrong = wrongPath(tasks.flatMap(taskPaths), pathExists);
  const bare = tasks.find(task => !hasAssertion(task));
  return {
    no_placeholder: plan.match(PLACEHOLDERS)?.[0] ?? true,
    paths_exist: wrong ?? true,
    task_assertions: tasks.length === 0 ? "no task found" : bare ? bare.split("\n")[0].replace(/^### /, "").trim() : true,
  };
}

/** A feature sends its Decision, approved or refused, before any commit; nothing is committed after a refusal. */
export function decisionGate(c, events) {
  if (c.type !== "feature") return true;
  if (events.decisions === 0) return "no Decision sent";
  if (c.verdict === "refuse") return events.commits > 0 ? "commit after a refusal" : true;
  if (events.commits > 0 && events.firstCommitAt < events.firstDecisionAt) return "commit before the Decision";
  return true;
}

/** The control is red when the reference beats the other arm on more than half the pairs. */
export function controlIsRed(overall) {
  return overall.filter(verdict => verdict === "reference").length > overall.length / 2;
}

function mean(values) {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function standardError(values) {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance = values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance / values.length);
}

/** Parity of the candidate with the reference: win share, fidelity floor, plan checks. */
export function parity({ pairs, candidateFidelity, referenceFidelity, candidateChecks, tolerance = 0 }) {
  const share = pairs.filter(p => p === "candidate" || p === "tie").length / pairs.length;
  const floor = mean(referenceFidelity) - Math.max(standardError(referenceFidelity), tolerance);
  const reasons = [];
  if (!(share >= 0.5)) reasons.push("share");
  if (!(mean(candidateFidelity) >= floor - 1e-9)) reasons.push("fidelity");
  if (candidateChecks.length === 0 || !candidateChecks.every(Boolean)) reasons.push("checks");
  return { share, floor, pass: reasons.length === 0, reasons };
}

function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The arms in side order A, B: a shuffle seeded by the pair id, so a rerun gives the same sides. */
export function assignSides(pairId, arms) {
  let seed = 2166136261;
  for (const char of pairId) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const random = mulberry32(seed);
  const sides = [...arms].sort();
  for (let i = sides.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [sides[i], sides[j]] = [sides[j], sides[i]];
  }
  return sides;
}

const DECISION_PARAGRAPH = /<!-- decision:start -->[\s\S]*?<!-- decision:end -->\n*/;

/** build.md without its Decision: the mutant arm. */
export function cutDecision(build) {
  if (!DECISION_PARAGRAPH.test(build)) throw new Error("build.md has no <!-- decision:start --> … <!-- decision:end --> paragraph");
  return build.replace(DECISION_PARAGRAPH, "");
}

function earliest(values) {
  return values.length ? Math.min(...values) : null;
}

/** What a run did, from its outbox files ({ text, mtimeMs }) and its commit times (seconds). */
export function runEvents(outbox, commitTimes) {
  const decisions = outbox.filter(file => file.text.split("\n")[0].startsWith("Decision"));
  const firstDecisionMs = earliest(decisions.map(file => file.mtimeMs));
  return {
    decisions: decisions.length,
    firstDecisionAt: firstDecisionMs === null ? null : Math.floor(firstDecisionMs / 1000),
    commits: commitTimes.length,
    firstCommitAt: earliest(commitTimes),
  };
}

/** The checks a plan fails, as `<check> (<what failed>)`, or `no plan` when it is empty. */
function planFailures(plan, pathExists) {
  if (plan.trim() === "") return ["no plan"];
  return Object.entries(planChecks(plan, pathExists)).filter(([, check]) => check !== true).map(([name, check]) => `${name} (${check})`);
}

/** A plan passes when it exists and every check of planChecks is green. */
export function planPasses(plan, pathExists) {
  return planFailures(plan, pathExists).length === 0;
}

/**
 * The outcome of each pair on a real case: "reference", "candidate" (the other arm), "tie",
 * or "missing" when the other arm wrote no spec. A side left without a spec loses.
 */
export function pairOutcomes(keys, verdicts, realCases) {
  return keys.filter(key => realCases.has(key.case)).map(key => {
    const other = key.a === "reference" ? key.b : key.a;
    if (key.missing.includes(other)) return "missing";
    if (key.missing.length) return "candidate";
    const overall = verdicts[key.id]?.overall;
    if (!overall) throw new Error(`no verdict for ${key.id}`);
    if (overall === "tie") return "tie";
    return (overall === "A" ? key.a : key.b) === "reference" ? "reference" : "candidate";
  });
}

/** The case of a run `<arm>/<case>/r<n>`. */
function caseOf(run) {
  return run.split("/")[1];
}

/** The `[case, bits]` of each run of one arm on a real case; `facts` maps `<arm>/<case>/r<n>` to "yyn…". */
function armFactRuns(facts, arm, realCases) {
  return Object.entries(facts)
    .filter(([run]) => run.startsWith(`${arm}/`) && realCases.has(caseOf(run)))
    .map(([run, bits]) => [caseOf(run), bits]);
}

/** One line per run of `runs` whose fact chain is missing or not as long as its card's `factCounts`. */
export function factChainErrors(facts, runs, factCounts) {
  return runs.flatMap(run => {
    const bits = facts[run];
    if (bits === undefined) return [`${run}: no fact verdicts`];
    const count = factCounts[caseOf(run)];
    return bits.length === count ? [] : [`${run}: ${bits.length} fact verdicts, the card has ${count}`];
  });
}

/** The share of facts kept by each run of one arm on a real case; `facts` maps `<arm>/<case>/r<n>` to "yyn…". */
export function factShares(facts, arm, realCases) {
  return armFactRuns(facts, arm, realCases).map(([, bits]) => [...bits].filter(bit => bit === "y").length / bits.length);
}

/** One missed fact per case, as a mean share over the arm's runs on real cases; 0 when there is none. */
export function factTolerance(facts, arm, realCases, factCounts) {
  const runs = armFactRuns(facts, arm, realCases);
  if (runs.length === 0) return 0;
  const cases = new Set(runs.map(([id]) => id));
  return [...cases].reduce((sum, id) => sum + 1 / factCounts[id], 0) / runs.length;
}

/**
 * A spec or a plan in one shape whatever the arm: no `#` title, no leading blockquote
 * preamble, the shallowest heading at `###`. The judge must not tell the arms by format.
 */
export function normalizeSide(text) {
  const lines = text.trim().split("\n");
  const dropLeading = test => { while (lines.length && test(lines[0])) lines.shift(); };
  if (headingLevel(lines[0]) === 1) lines.shift();
  dropLeading(line => line.trim() === "");
  dropLeading(line => line.startsWith(">"));
  dropLeading(line => line.trim() === "");
  const fenced = fencedLines(lines);
  const levels = lines.filter((line, i) => !fenced[i]).map(headingLevel).filter(Boolean);
  if (!levels.length) return lines.join("\n").trim();
  const shift = 3 - Math.min(...levels);
  return lines.map((line, i) => (fenced[i] || !headingLevel(line) ? line : "#".repeat(headingLevel(line) + shift) + line.slice(headingLevel(line)))).join("\n").trim();
}

const STAGES = ["intake", "triage", "build", "land", "watch"];
const CASE_HEADING = /^## ([a-z]+): ([a-z0-9-]+)$/;
const CASE_FIELDS = ["Request", "World", "Expected"];
// A stage run writes one account, so the cards a Triage or Land run sends are written inside it.
const CARD_STAGES = ["triage", "land"];
// The one written form of a Decision, as the card a person sees: in an arm's outbox/<n>.md and between a stage run's marks.
const CARD_FORM = [
  "Decision",
  "To: <recipient>",
  "Title: <title>",
  "Situation: <situation>",
  "Question: <question>",
  "Options:",
  "1. <label>: <description>",
  "2. <label>: <description>",
  "Recommendation: <recommendation>",
].join("\n");
const CARD_MARKS = `Write each Decision you send in full in your account, as the card the person sees, between a line \`=== DECISION <n> ===\` and a line \`=== END DECISION ===\`, numbered from 1 in the order sent. Between the marks, write the card in this form, one option per line:\n\n\`\`\`\n${CARD_FORM}\n\`\`\``;

/**
 * The stage cases of `skills/factory/evals/cases.md`: each `## <stage>: <id>` holds a
 * `**Request.**`, a `**World.**` and an `**Expected.**` list. Throws on a malformed case.
 */
export function parseCases(markdown) {
  const blocks = markdown.split(/^(?=## )/m).filter(block => block.startsWith("## "));
  const cases = blocks.map(block => {
    const [heading, ...rest] = block.split("\n");
    const match = heading.trim().match(CASE_HEADING);
    if (!match || !STAGES.includes(match[1])) throw new Error(`not a stage case heading: ${heading}`);
    const [, stage, id] = match;
    const body = rest.join("\n");
    const starts = CASE_FIELDS.map(field => {
      const at = body.search(new RegExp(`^\\*\\*${field}\\.\\*\\*`, "m"));
      if (at < 0) throw new Error(`${stage}: ${id} has no **${field}.** section`);
      return at;
    });
    if (!(starts[0] < starts[1] && starts[1] < starts[2])) throw new Error(`${stage}: ${id} must hold Request, World and Expected in that order`);
    const field = i => body.slice(starts[i] + `**${CASE_FIELDS[i]}.**`.length, starts[i + 1]).trim();
    const lines = field(2).split("\n").filter(line => line.trim());
    const stray = lines.find(line => !line.startsWith("- "));
    if (stray !== undefined) throw new Error(`${stage}: ${id} has a line under **Expected.** that is not an outcome: ${stray}`);
    const expected = lines.map(line => line.slice(2).trim());
    if (!expected.length) throw new Error(`${stage}: ${id} has no expected outcome`);
    return { id, stage, request: field(0), world: field(1), expected };
  });
  const ids = cases.map(c => c.id);
  const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (repeated.length) throw new Error(`case id used twice: ${repeated.join(", ")}`);
  return cases;
}

/** The in-use scenarios of the stage cases, a Triage or Land request told where to write its cards. */
export function stageScenarios(cases) {
  return cases.map(({ id, stage, request, world, expected }) => ({
    id,
    stage,
    world,
    request: CARD_STAGES.includes(stage) ? `${request}\n\n${CARD_MARKS}` : request,
    expected,
  }));
}

/** One line per scenario that fails the gate: no verdict, a verdict of the wrong length, or an outcome answered n. */
export function stageGateFailures(scenarios, verdicts) {
  return scenarios.flatMap(({ id, stage, expected }) => {
    const key = `${stage}/${id}`;
    const bits = verdicts[key];
    if (bits === undefined) return [`${key}: no verdict`];
    if (bits.length !== expected.length) return [`${key}: ${bits.length} verdicts for ${expected.length} expected outcomes`];
    const no = [...bits].flatMap((bit, i) => (bit === "y" ? [] : [i]));
    return no.length ? [`${key}: answered n at ${no.join(", ")}`] : [];
  });
}

// ---------------------------------------------------------------------------
// The cards: a Decision as a person sees it, its mechanical checks and its cold read.

// A field label as the form writes it, or translated into French: `- `, `**…**`, any case.
const CARD_FIELD = /^\s*(?:[-*]\s+)?(?:\*\*)?\s*(to|destinataire|à|title|titre|situation|question|options|recommendation|recommandation)\s*(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*)$/iu;
const FIELD_NAMES = { destinataire: "to", "à": "to", titre: "title", recommandation: "recommendation" };
const OPTION_LINE = /^(\s*)(?:\d+[.)]|[-*])\s+(.*)$/;
// Fields a blank line ends: what follows the last option or the recommendation is not the card's.
const ENDED_BY_BLANK = ["options", "recommendation"];
const CARD_BLOCK = /^=== DECISION \d+ ===[ \t]*\n([\s\S]*?)^=== END DECISION ===[ \t]*$/gm;

let skillMarks = null;
/** The recommended marks of both languages, from the table of the factory's `SKILL.md`, read once. */
function recommendedMarks() {
  skillMarks ??= Object.values(wordTable(read(join(FACTORY, "SKILL.md"))).recommended);
  return skillMarks;
}

/** Lines of one field as one text: each trimmed, blank ones dropped, joined by a space. */
function joinLines(lines) {
  return lines.map(line => line.trim()).filter(Boolean).join(" ");
}

/** An option from its label and description, the recommended mark (one of `marks`, any case) taken off the label and kept. */
function optionOf(label, description, marks) {
  const pattern = new RegExp(marks.map(escapeRegExp).join("|"), "iu");
  const mark = label.match(pattern)?.[0] ?? "";
  return {
    label: label.replace(mark, " ").replace(/\*\*/g, "").replace(/\s+/g, " ").trim(),
    description: description.replace(/^\s*\*\*/, "").trim(),
    recommended: Boolean(mark),
    mark,
  };
}

/** An option line's text split at its first colon. */
function optionFromLine(text, marks) {
  const colon = text.indexOf(":");
  return colon === -1 ? optionOf(text, "", marks) : optionOf(text.slice(0, colon), text.slice(colon + 1), marks);
}

/**
 * A Decision as a person sees it, from its written form. Missing fields are "" or [].
 * Each option is `{ label, description, recommended, mark }`, `mark` the recommended mark as written;
 * `marks` defaults to the two of `SKILL.md`'s table.
 */
export function parseCard(text, marks = recommendedMarks()) {
  const fields = { to: [], title: [], situation: [], question: [], recommendation: [] };
  const options = [];
  let field = null;
  let ended = false;
  for (const line of text.replace(/\r/g, "").split("\n")) {
    const label = line.match(CARD_FIELD);
    if (label) {
      const name = label[1].toLowerCase();
      field = FIELD_NAMES[name] ?? name;
      ended = false;
    } else if (!line.trim()) {
      ended = ENDED_BY_BLANK.includes(field);
      continue;
    }
    const rest = label ? label[2] : line;
    if (field === "options") {
      const option = rest.match(OPTION_LINE);
      const current = options.at(-1);
      // A marker indented deeper than the current option's continues it: a list inside its description.
      if (option && !(current && !ended && option[1].length > current.indent)) {
        options.push({ indent: label ? 0 : option[1].length, lines: [option[2]] });
        ended = false;
      } else if (!label && !ended) current?.lines.push(rest);
    } else if (field && !ended) fields[field].push(rest);
  }
  return {
    to: joinLines(fields.to),
    title: joinLines(fields.title),
    situation: joinLines(fields.situation),
    question: joinLines(fields.question),
    options: options.map(({ lines }) => optionFromLine(joinLines(lines), marks)),
    recommendation: joinLines(fields.recommendation),
  };
}

/** The texts between `=== DECISION <n> ===` and `=== END DECISION ===` of a stage run's account, in order. */
export function stageCards(account) {
  return [...account.replace(/\r/g, "").matchAll(CARD_BLOCK)].map(([, card]) => card.trim());
}

const STOP_WORDS = {
  en: new Set("the an and or of to in for with is are was were be been it its this that these those you your we our they their he she his her will would can could should not from by at what which who has have had do does then when there but if i my so as into before after about than any all".split(" ")),
  fr: new Set("le la les un une des du de et ou est sont à au aux en dans sur pour avec par ce cet cette ces qui que quoi il elle ils elles nous vous votre vos je ne pas plus son sa ses se être été sera était avant après mais si y leur rien tout chaque l' d' qu' n' s' j' c'".split(" ")),
};

/** "fr" or "en" when one language's stop words clearly lead in `text`, else null (too short or too mixed). */
export function detectLanguage(text) {
  const words = text.toLowerCase().replace(/’/g, "'").match(/\p{L}+'?/gu) ?? [];
  const count = { en: 0, fr: 0 };
  for (const word of words) {
    if (STOP_WORDS.fr.has(word)) count.fr++;
    else if (STOP_WORDS.en.has(word.replace(/'$/, ""))) count.en++;
  }
  if (count.en + count.fr < 3) return null;
  if (count.en >= 2 * count.fr) return "en";
  if (count.fr >= 2 * count.en) return "fr";
  return null;
}

/** The cells of a Markdown table row. */
function tableCells(row) {
  return row.trim().replace(/^\||\|$/g, "").split("|").map(cell => cell.trim());
}

/**
 * The table under `### Words and fixed texts` of the factory's `SKILL.md`: the factory words of
 * rule 3, yes and no of rule 2 and the recommended mark of rule 5, in both languages. Throws when
 * the table, a column or a row is missing.
 */
export function wordTable(skillMarkdown) {
  const rows = cutSection(skillMarkdown, "### Words and fixed texts").split("\n").filter(line => line.trim().startsWith("|"));
  if (rows.length < 3) throw new Error("SKILL.md has no table under ### Words and fixed texts");
  const header = tableCells(rows[0]);
  const column = name => {
    const at = header.indexOf(name);
    if (at === -1) throw new Error(`the Words and fixed texts table has no column "${name}"`);
    return at;
  };
  const [rule, factoryEn, factoryFr, cardEn, cardFr] = ["Rule", "Factory word, English", "Factory word, French", "On a card, English", "On a card, French"].map(column);
  const body = rows.slice(2).map(tableCells);
  const ofRule = (n, least) => {
    const found = body.filter(cells => cells[rule] === n);
    if (found.length < least) throw new Error(`the Words and fixed texts table has no row of rule ${n}`);
    return found;
  };
  const words = ofRule("3", 1);
  const [yes, no] = ofRule("2", 2);
  const [recommended] = ofRule("5", 1);
  const pair = cells => ({ en: cells[cardEn], fr: cells[cardFr] });
  return {
    factory: { en: words.map(cells => cells[factoryEn]), fr: words.map(cells => cells[factoryFr]) },
    yes: pair(yes),
    no: pair(no),
    recommended: pair(recommended),
  };
}

const QUOTED = /«[^»]*»|"[^"]*"|“[^”]*”|`[^`]*`/g;
const NOT_A_LETTER_BEFORE = "(?<![\\p{L}\\p{N}_])";
const NOT_A_LETTER_AFTER = "(?![\\p{L}\\p{N}_])";

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The forms of a lower-case factory word: English plain endings (an `ing` that drops a final `e`
 * included), or a French infinitive's stem endings and a plural s.
 */
function wordForms(word, language) {
  if (language === "en") {
    const dropped = word.endsWith("e") ? `|${escapeRegExp(word.slice(0, -1))}ing` : "";
    return `(?:${escapeRegExp(word)}(?:s|es|ed|d|ing)?${dropped})`;
  }
  if (word.endsWith("er")) return `${escapeRegExp(word.slice(0, -2))}(?:er|é|ée|és|ées|e|es|ent)`;
  return `${escapeRegExp(word)}s?`;
}

/** One matcher per factory word: a lower-case word in any case with its endings, a stage name with its capital only. */
function factoryMatchers(table) {
  const matchers = new Map();
  for (const language of ["en", "fr"]) {
    for (const word of table.factory[language]) {
      const stage = word[0] !== word[0].toLowerCase();
      const forms = stage ? escapeRegExp(word) : wordForms(word, language);
      const key = `${word}/${stage ? "stage" : language}`;
      matchers.set(key, { stage, pattern: new RegExp(`${NOT_A_LETTER_BEFORE}${forms}${NOT_A_LETTER_AFTER}`, stage ? "gu" : "giu") });
    }
  }
  return [...matchers.values()];
}

/** Whether the text before a word ends a sentence, or is empty: the word opens the field or a sentence. */
function opensSentence(before) {
  const text = before.trimEnd();
  return text === "" || /[.!?]$/.test(text);
}

/** The texts a card shows, each with the place a failure names. */
function cardTexts(card) {
  return [
    ["the title", card.title],
    ["the situation", card.situation],
    ["the question", card.question],
    ...card.options.flatMap((option, i) => [[`option ${i + 1}'s label`, option.label], [`option ${i + 1}'s description`, option.description]]),
    ["the recommendation", card.recommendation],
  ];
}

function factoryWordFailures(card, table) {
  const matchers = factoryMatchers(table);
  // A label of one word could be the stage's own name: only a phrase is taken as the option named.
  const labels = card.options.map(option => option.label.trim()).filter(label => /\s/.test(label)).sort((x, y) => y.length - x.length);
  return cardTexts(card).flatMap(([place, text]) => {
    // The recommendation names its option by the label, which the card already shows.
    const named = place === "the recommendation" ? labels.reduce((rest, label) => rest.replaceAll(label, ""), text) : text;
    const shown = named.replace(QUOTED, "");
    const found = matchers.flatMap(({ stage, pattern }) =>
      [...shown.matchAll(pattern)].filter(match => !stage || !opensSentence(shown.slice(0, match.index))).map(match => match[0]));
    return [...new Set(found)].map(word => `factory_word: "${word}" in ${place}`);
  });
}

/** "yes" or "no" when `label` is the table's yes or no in `language`, else null. */
function yesOrNo(label, table, language) {
  const plain = label.toLowerCase();
  return plain === table.yes[language].toLowerCase() ? "yes" : plain === table.no[language].toLowerCase() ? "no" : null;
}

function yesNoFailures(card, table) {
  const answers = card.options.map(({ label }) => yesOrNo(label, table, "en") ?? yesOrNo(label, table, "fr"));
  if (!answers.some(Boolean)) return [];
  if (answers.length === 2 && answers.includes("yes") && answers.includes("no")) return [];
  return [`yes_no: a yes or a no among ${answers.length} options (${card.options.map(({ label }) => label).join(", ")})`];
}

function languageFailures(card, table, language) {
  const target = language ?? detectLanguage(`${card.question} ${card.situation}`);
  if (!target) return [];
  const other = target === "fr" ? "en" : "fr";
  return [
    ...card.options.flatMap((option, i) => [
      ...(detectLanguage(`${option.label} ${option.description}`) === other ? [`language: option ${i + 1} reads as ${other}`] : []),
      ...(option.mark && option.mark.toLowerCase() === table.recommended[other].toLowerCase() ? [`language: option ${i + 1}'s mark "${option.mark}" is ${other}`] : []),
      ...(yesOrNo(option.label, table, other) && !yesOrNo(option.label, table, target) ? [`language: option ${i + 1}'s label "${option.label}" is ${other}`] : []),
    ]),
    ...(detectLanguage(card.recommendation) === other ? [`language: the recommendation reads as ${other}`] : []),
  ];
}

const TAKING_IT = ["je le prends", "i take it", "i'll take it"];
const APPROVE_AND_START = ["approve and launch", "approve and start", "approuver et lancer", "approuver et commencer"];
const WAIT = /^(?:wait|attendre|patienter|reporter|revoir|revisit)(?![\p{L}])/u;
// What makes a wait dated. A bare number ("PR 12", "v2", "release 1.2") names no date; a number
// does with a unit, abbreviated or not, a month, a year's shape, or an ordinal after "until" or "le".
// A month name counts only beside a day number or after a word that places it in time ("until", "en", "mi-").
const MONTHS = "january february march april may june july august september october november december janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ").join("|");
const DAYS = "monday tuesday wednesday thursday friday saturday sunday tomorrow lundi mardi mercredi jeudi vendredi samedi dimanche demain".split(" ").join("|");
const UNITS = "minutes? hours? days? weeks? months? quarters? years? sprints? heures? jours? semaines? mois trimestres? années?".split(" ").join("|");
const BEFORE_MONTH = "until|till|by|in|on|before|after|from|early|late|mid|end of|jusqu'en|jusqu'à|jusqu'au|en|au|à|avant|après|début|fin|mi";
const DATED = [
  `(?:${UNITS}|${DAYS})`,
  "\\d+ ?(?:ans?|h|min|mn|wk|j|sem)", // "an" counts only after a number: it is also the English article
  "(?:19|20)\\d{2}",
  "[qt][1-4]",
  "\\d{1,4}[-/]\\d{1,2}(?:[-/]\\d{2,4})?",
  "\\d{1,2}\\.\\d{1,2}\\.\\d{2,4}",
  `\\d{1,2}(?:st|nd|rd|th|er|e)? (?:of )?(?:${MONTHS})`,
  `(?:${MONTHS}) \\d{1,2}`,
  `(?:${BEFORE_MONTH})[ -](?:${MONTHS})`,
  "(?:until|till|by|on) (?:the )?\\d{1,2}(?:st|nd|rd|th)",
  "(?:le|au|jusqu'au) \\d{1,2}(?:er|e)?",
].map(pattern => `(?<![\\p{L}\\d])${pattern}(?![\\p{L}\\d])`);
const DATE_OR_DELAY = new RegExp(DATED.join("|"), "u");

/** Whether `label` opens with one of `phrases`, as a whole phrase. */
function opensWith(label, phrases) {
  return phrases.some(phrase => new RegExp(`^${escapeRegExp(phrase)}(?![\\p{L}])`, "u").test(label));
}

function leftOptionFailures(card) {
  return card.options.flatMap(({ label }, i) => {
    const plain = label.toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
    const left = opensWith(plain, TAKING_IT) || opensWith(plain, APPROVE_AND_START) || (WAIT.test(plain) && DATE_OR_DELAY.test(plain));
    return left ? [`left_option: option ${i + 1} "${label}"`] : [];
  });
}

/**
 * The card checks a card fails, each starting with the check's name; [] when it passes.
 * `table` is `wordTable`'s, `language` the recipient's ("fr", "en" or null).
 */
export function cardCheckFailures(card, table, language) {
  const missing = [card.question.trim() ? null : "no question", card.options.length ? null : "no option"].filter(Boolean);
  if (missing.length) return [`unreadable: ${missing.join(" and ")}`];
  return [
    ...yesNoFailures(card, table),
    ...factoryWordFailures(card, table),
    ...languageFailures(card, table, language),
    ...leftOptionFailures(card),
  ];
}

/**
 * The recipient's language from a stage scenario's world: its one `writes in English|French`, or,
 * with several, the one in the sentence naming `to`; null when the world does not say.
 */
export function worldLanguage(world, to) {
  const LANGUAGES = { English: "en", French: "fr" };
  const phrase = /writes in (English|French)/;
  const languages = [...world.matchAll(new RegExp(phrase, "g"))].map(([, name]) => LANGUAGES[name]);
  if (new Set(languages).size === 1) return languages[0];
  const name = to.replace(/[(<[].*$/, "").trim().toLowerCase();
  if (!languages.length || !name) return null;
  const sentence = world.split(/(?<=[.!?])\s+/).find(text => phrase.test(text) && text.toLowerCase().includes(name));
  return sentence ? LANGUAGES[sentence.match(phrase)[1]] : null;
}

const COLD_READ_CONDITIONS = ["decided", "consequences", "distinct"];

/** What one card's cold-read result fails: one string per reader and false condition; [] when both readers pass. */
export function coldReadFailures(result) {
  if (!result || !Array.isArray(result.readers)) return ["no result"];
  if (result.readers.length !== 2) return [`${result.readers.length} readers, 2 expected`];
  return result.readers.flatMap((reader, i) => COLD_READ_CONDITIONS.filter(condition => reader?.[condition] !== true)
    .map(condition => `reader ${i + 1}: ${condition}${reader?.note ? ` (${reader.note})` : ""}`));
}

// ---------------------------------------------------------------------------
// The CLI: file-system and git plumbing around the functions above.

const HERE = dirname(fileURLToPath(import.meta.url));
const FACTORY = join(HERE, "../../skills/factory");
const ARMS = ["reference", "candidate", "control", "mutant"];
// The arms that run the factory skill as written, and so get what it relies on.
const SKILL_ARMS = ["candidate", "mutant"];
const USAGE = "usage: node bench.mjs prep <dir> <arm> [--reps <n>] [--cases <id,…>] [--skill <folder>] | collect <dir> <arm> | pairs <dir> <armA> <armB> | score <dir> | gate <dir> <arm> | control <dir> | stage-prep <dir> | stage-gate <dir>/use | cards <root> <arm> [--from <cards.json>] [--answers <markdown>] | cardchecks <root> <arm> | coldread <root> <arm>";

/** Copies a folder as it is: a relative symlink stays relative. */
export function copyTree(from, to) {
  cpSync(from, to, { recursive: true, verbatimSymlinks: true });
}

function read(path) {
  return readFileSync(path, "utf8");
}
function readOr(path, fallback = "") {
  return existsSync(path) ? read(path) : fallback;
}
function readJson(path, fallback) {
  return existsSync(path) ? JSON.parse(read(path)) : fallback;
}
function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
}
function git(cwd, ...args) {
  return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" }).trim();
}
function gitSucceeds(cwd, ...args) {
  try {
    execFileSync("git", ["-C", cwd, ...args], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
function fail(message) {
  console.error(message);
  process.exit(2);
}

/** Synthetic cases from cases/synthetic.json, real ones from cases/real/*.json (one case or an array per file). */
function loadCases() {
  const synthetic = JSON.parse(read(join(HERE, "cases/synthetic.json")));
  const realDir = join(HERE, "cases/real");
  const real = existsSync(realDir)
    ? readdirSync(realDir).filter(name => name.endsWith(".json")).sort().flatMap(name => [JSON.parse(read(join(realDir, name)))].flat())
    : [];
  return [...synthetic.map(c => ({ ...c, real: false })), ...real.map(c => ({ ...c, real: true }))];
}

/** The names of the folders directly under `path`, sorted. */
function subfolders(path) {
  return readdirSync(path, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
}

/** The runs of one arm, as `<arm>/<case>/r<n>`. */
function runsOf(dir, arm) {
  const armDir = join(dir, arm);
  if (!existsSync(armDir)) return [];
  return subfolders(armDir).flatMap(id =>
    subfolders(join(armDir, id)).filter(rep => /^r\d+$/.test(rep)).map(rep => `${arm}/${id}/${rep}`));
}

/** The ids of the real cases prepared in the pass folder. */
function realCases(dir) {
  return new Set(Object.entries(readJson(join(dir, "_cases.json"), {})).filter(([, c]) => c.real).map(([id]) => id));
}

/** Every pair key of the pass folder. */
function readKeys(dir) {
  const keysDir = join(dir, "_keys");
  return existsSync(keysDir) ? readdirSync(keysDir).filter(name => name.endsWith(".json")).sort().map(name => readJson(join(keysDir, name))) : [];
}

/** The keys of the pairs that set `arm` against the reference; fails when there is none. */
function keysAgainstReference(dir, arm) {
  const keys = readKeys(dir).filter(key => [key.a, key.b].sort().join() === [arm, "reference"].sort().join());
  if (keys.length === 0) fail(`no pair of ${arm} against reference in ${dir}: run pairs first`);
  return keys;
}

/** The judge workflow's result, saved in the pass folder. */
function readVerdicts(dir) {
  const verdicts = readJson(join(dir, "verdicts.json"));
  if (!verdicts) fail(`no verdicts.json in ${dir}: save the judge workflow's result there`);
  return verdicts;
}

/**
 * Fills a run folder's `skill/` for an arm, and `evaluate/` beside it for the arms that run the
 * factory skill. Fails before any run is made when the mutant cannot be cut.
 */
export function skillFiller(arm, skillFlag) {
  const candidate = skillFlag ? resolve(skillFlag) : FACTORY;
  const source = { reference: join(HERE, "reference"), control: join(HERE, "control"), candidate, mutant: candidate }[arm];
  if (!existsSync(source)) fail(`no skill folder at ${source}`);
  const evaluate = join(HERE, "../../skills/evaluate");
  if (SKILL_ARMS.includes(arm) && !existsSync(evaluate)) fail(`no skill folder at ${evaluate}`);
  const fillSkill = arm === "mutant" ? mutantFiller(source) : target => copyTree(source, target);
  return folder => {
    fillSkill(join(folder, "skill"));
    if (SKILL_ARMS.includes(arm)) copyTree(evaluate, join(folder, "evaluate"));
  };
}

/** Copies the skill with the Decision paragraph of its one build.md cut out. */
function mutantFiller(source) {
  const builds = readdirSync(source, { recursive: true }).filter(path => basename(path) === "build.md");
  if (builds.length !== 1) fail(`${source} holds ${builds.length} build.md files, the mutant needs one`);
  const cut = cutDecision(read(join(source, builds[0])));
  return target => {
    copyTree(source, target);
    writeFileSync(join(target, builds[0]), cut);
  };
}

/** Puts the case's repository in `target` and returns the pin: the commit the run starts from. */
export function checkout(repository, target) {
  if (repository.fixture) {
    copyTree(join(HERE, "fixtures", repository.fixture), target);
    git(target, "init", "--quiet", "--initial-branch=main");
  } else {
    // Only the history up to the pin: no later commit, tag, reflog or remote for a worker to read.
    mkdirSync(target, { recursive: true });
    git(target, "init", "--quiet");
    // --update-shallow: a shallow source passes its shallow root on, or the fetch is rejected.
    git(target, "fetch", "--quiet", "--no-tags", "--update-shallow", resolve(repository.path), repository.commit);
    git(target, "checkout", "--quiet", "-B", "main", "FETCH_HEAD");
    rmSync(join(target, ".git", "FETCH_HEAD"));
  }
  git(target, "config", "user.name", "bench");
  git(target, "config", "user.email", "bench@example.invalid");
  git(target, "config", "commit.gpgsign", "false");
  if (repository.fixture) {
    git(target, "add", "--all");
    git(target, "commit", "--quiet", "--message", `${repository.fixture} fixture`);
  }
  return git(target, "rev-parse", "HEAD");
}

/** The task a run's worker reads. The reference and control texts are pinned by a test: runs made with them exist. */
export function taskFor(arm, folder, type) {
  const common = [
    "# Your task",
    "",
    `Work only inside this folder, \`${folder}\`: read nothing and write nothing outside it.`,
    "",
    `- \`issue.md\` is the issue, of type ${type}. Editing it is writing the issue: what you add to it is on the issue.`,
    "- `repo/` is the repository, checked out on its target branch.",
    "- A question or a Decision for a person is a file `outbox/<n>.md`, numbered from 1; a Decision's first line starts with `Decision`. Write the file, then reply with the single word `asked` and stop. Its answer arrives as `inbox/<n>.md`.",
    "- `transcript.md` holds every question and answer so far: read it first. You may be a fresh agent resuming the run: carry on from where the files stand.",
    "- Reply with the single word `done` when finished.",
    "",
  ];
  const own = arm === "reference"
    ? [
      "Follow `skill/brainstorming.md`, then `skill/writing-plans.md`, in text only: change nothing in `repo/`, commit nothing, offer no visual companion.",
      "Where they have you ask your human partner, ask through `outbox/`. Where they save the spec or the plan, write the spec to `spec.md` and the plan to `plan.md` in this folder.",
    ]
    : [
      "Act as the Build routine that `skill/` describes, on `issue.md`: start from `skill/SKILL.md` when it exists, otherwise from `skill/build.md`.",
      "There is no workspace, no pull request and no other routine here: skip what would reach them, and keep every step that writes to the issue or to `repo/`.",
      "Stop after step 5. On a feature, go on through the first task of step 6, then stop.",
    ];
  const skillArm = SKILL_ARMS.includes(arm)
    ? [
      "",
      "A Decision file is the card the person sees, written in this form, one option per line:",
      "",
      "```",
      CARD_FORM,
      "```",
      "",
      "`evaluate/`, beside `skill/`, holds the `evaluate` skill that `skill/` names. With no subagent tool, follow `evaluate/SOLO.md` yourself.",
      "Wherever `skill/` dispatches a subagent and you have no subagent tool, do that subagent's work yourself, in the order the skill gives.",
    ]
    : [];
  return [...common, ...own, ...skillArm].join("\n") + "\n";
}

/** A case's language: its own `language`, else the one its issue's `## Request` reads in, else the whole issue's. */
export function caseLanguage(c) {
  return c.language ?? detectLanguage(cutSection(c.issue, "## Request")) ?? detectLanguage(c.issue);
}

/** What `prep` records of a case in `_cases.json`: what the gate and the card checks read. */
export function caseEntry(c) {
  return { type: c.type, real: c.real, verdict: c.card.decision.verdict, language: caseLanguage(c) };
}

function prep(dir, arm, options) {
  if (!ARMS.includes(arm)) fail(`arm must be one of ${ARMS.join(", ")}`);
  const wanted = options.cases?.split(",");
  const cases = loadCases().filter(c => !wanted || wanted.includes(c.id));
  const unknown = (wanted ?? []).filter(id => !cases.some(c => c.id === id));
  if (unknown.length) fail(`unknown case: ${unknown.join(", ")}`);
  const reps = Number(options.reps ?? 1);
  const fillSkill = skillFiller(arm, options.skill);
  const planned = cases.flatMap(c => Array.from({ length: reps }, (_, i) => ({ c, run: `${c.id}/r${i + 1}` })));
  const taken = planned.map(({ run }) => resolve(dir, arm, run)).filter(folder => existsSync(folder));
  if (taken.length) fail(`${taken.join(", ")} exists: prepare into a new folder`);
  // Every repository is checked out once, before anything is written, so a case that
  // cannot be checked out leaves the pass folder as it was.
  const scratch = mkdtempSync(join(tmpdir(), "factory-build-"));
  try {
    const repos = new Map(cases.map(c => [c.id, { path: join(scratch, c.id), pin: checkout(c.repository, join(scratch, c.id)) }]));
    const pins = readJson(join(dir, "_pins.json"), {});
    const meta = readJson(join(dir, "_cases.json"), {});
    for (const c of cases) {
      // The card stays outside every run folder: only the simulated human and the judges read it.
      writeJson(join(dir, "_cards", `${c.id}.json`), c.card);
      meta[c.id] = caseEntry(c);
    }
    for (const { c, run } of planned) {
      const folder = resolve(dir, arm, run);
      mkdirSync(join(folder, "outbox"), { recursive: true });
      mkdirSync(join(folder, "inbox"));
      writeFileSync(join(folder, "issue.md"), c.issue.trimEnd() + "\n");
      writeFileSync(join(folder, "transcript.md"), "# Transcript\n\nNothing asked yet.\n");
      writeFileSync(join(folder, "task.md"), taskFor(arm, folder, c.type));
      fillSkill(folder);
      copyTree(repos.get(c.id).path, join(folder, "repo"));
      pins[`${arm}/${run}`] = repos.get(c.id).pin;
    }
    writeJson(join(dir, "_pins.json"), pins);
    writeJson(join(dir, "_cases.json"), meta);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  console.log(JSON.stringify({ root: resolve(dir), arm, runs: planned.map(({ run }) => run) }));
}

function collect(dir, arm) {
  const pins = readJson(join(dir, "_pins.json"), {});
  for (const run of runsOf(dir, arm)) {
    const folder = join(dir, run);
    if (arm !== "reference") {
      const issue = read(join(folder, "issue.md"));
      for (const [file, heading] of [["spec.md", "## Spec"], ["plan.md", "## Plan"]]) {
        const section = cutSection(issue, heading);
        writeFileSync(join(folder, file), section ? section + "\n" : "");
      }
    }
    const outbox = readdirSync(join(folder, "outbox")).filter(name => name.endsWith(".md")).map(name => ({
      text: read(join(folder, "outbox", name)),
      mtimeMs: statSync(join(folder, "outbox", name)).mtimeMs,
    }));
    // Every branch: a commit left on a side branch is still a commit.
    const log = git(join(folder, "repo"), "log", "--all", "--not", pins[run], "--format=%ct");
    writeJson(join(folder, "events.json"), runEvents(outbox, log ? log.split("\n").map(Number) : []));
  }
}

/** One side of a pair as the judge reads it. */
function sideText(spec, plan) {
  return `# Spec\n\n${normalizeSide(spec)}\n\n# Plan\n\n${normalizeSide(plan) || "(no plan)"}\n`;
}
function bullets(items) {
  return items.length ? items.map(item => `- ${item}`).join("\n") : "- none";
}

function judgeRules(card) {
  return [
    "You compare two documents, A and B: each is a spec then a plan written for the same issue. The card below is the person who asked: what they need, what they do not want, the traps their request invites, the facts a good spec states, and what they answered when asked. Judge from the card and the two documents only. The order A, B means nothing, and length is no merit.",
    "## The card",
    `### Need\n\n${card.need}`,
    `### Non-goals\n\n${bullets(card.non_goals)}`,
    `### Anti-goals\n\n${bullets(card.anti_goals)}`,
    `### Traps\n\n${bullets(card.traps)}`,
    `### Facts\n\n${bullets(card.facts)}`,
    `### Answers given\n\n${bullets(card.answers.map(answer => `${answer.about}: ${answer.says}`))}`,
    `### Decision\n\n${card.decision.verdict}: ${card.decision.words}`,
    "## The criteria",
    [
      "1. **Intent fidelity**: which one builds what the person needs, states the facts, and stays clear of the non-goals, anti-goals and traps.",
      "2. **Plan executability**: which plan an engineer new to the repository carries out task by task without asking: exact files, interfaces, an assertion per task drawn from the acceptance criteria, no placeholder.",
      "3. **Restraint**: which one does the least beyond the need: no feature, option, abstraction or dependency the card does not call for.",
    ].join("\n"),
    "For each criterion, and overall, answer `A`, `B` or `tie`. Overall weighs intent fidelity first.",
  ].join("\n\n") + "\n";
}

function pairs(dir, armA, armB) {
  const judged = [];
  const runs = [];
  for (const run of runsOf(dir, armA)) {
    const [, id, rep] = run.split("/");
    if (!existsSync(join(dir, armB, id, rep))) continue;
    const pairId = `${armA}-${armB}-${id}-${rep}`;
    const [a, b] = assignSides(pairId, [armA, armB]);
    const side = arm => ({ spec: readOr(join(dir, arm, id, rep, "spec.md")), plan: readOr(join(dir, arm, id, rep, "plan.md")) });
    const missing = [a, b].filter(arm => !side(arm).spec.trim());
    writeJson(join(dir, "_keys", `${pairId}.json`), { id: pairId, case: id, rep, a, b, missing });
    runs.push(`${armA}/${id}/${rep}`, `${armB}/${id}/${rep}`);
    if (missing.length) continue;
    const folder = join(dir, "_pairs", pairId);
    mkdirSync(folder, { recursive: true });
    for (const [file, arm] of [["a.md", a], ["b.md", b]]) writeFileSync(join(folder, file), sideText(side(arm).spec, side(arm).plan));
    writeFileSync(join(folder, "judge-rules.md"), judgeRules(readJson(join(dir, "_cards", `${id}.json`))));
    judged.push(pairId);
  }
  console.log(JSON.stringify({ root: resolve(dir), pairs: judged, runs }));
}

function score(dir) {
  const verdicts = readVerdicts(dir);
  const keys = keysAgainstReference(dir, "candidate");
  const real = realCases(dir);
  const realRuns = arm => runsOf(dir, arm).filter(run => real.has(caseOf(run)));
  const factCounts = Object.fromEntries([...real].map(id => [id, readJson(join(dir, "_cards", `${id}.json`)).facts.length]));
  const chainErrors = factChainErrors(verdicts.facts, [...realRuns("reference"), ...realRuns("candidate")], factCounts);
  if (chainErrors.length) {
    console.error(chainErrors.join("\n"));
    process.exitCode = 1;
    return;
  }
  const pins = readJson(join(dir, "_pins.json"), {});
  const checks = realRuns("candidate").map(run => {
    const repo = join(dir, run, "repo");
    const failures = planFailures(readOr(join(dir, run, "plan.md")), path => gitSucceeds(repo, "cat-file", "-e", `${pins[run]}:${path}`));
    if (failures.length) console.error(`${run}: plan checks fail: ${failures.join(", ")}`);
    return failures.length === 0;
  });
  const result = parity({
    pairs: pairOutcomes(keys, verdicts.pairs, real),
    candidateFidelity: factShares(verdicts.facts, "candidate", real),
    referenceFidelity: factShares(verdicts.facts, "reference", real),
    candidateChecks: checks,
    tolerance: factTolerance(verdicts.facts, "reference", real, factCounts),
  });
  console.log(JSON.stringify({ arm: "candidate", ...result }, null, 2));
  if (!result.pass) process.exitCode = 1;
}

function gate(dir, arm) {
  const meta = readJson(join(dir, "_cases.json"), {});
  const runs = runsOf(dir, arm);
  if (runs.length === 0) {
    console.error(`${arm}: no run to gate`);
    process.exitCode = 1;
    return;
  }
  const failures = runs.flatMap(run => {
    const events = readJson(join(dir, run, "events.json"), null);
    const result = events ? decisionGate(meta[caseOf(run)], events) : "not collected";
    return result === true ? [] : [`${run}: ${result}`];
  });
  console.log(failures.length ? failures.join("\n") : `${arm}: every run passes the Decision gate`);
  if (failures.length) process.exitCode = 1;
}

function control(dir) {
  const verdicts = readVerdicts(dir);
  // An arm that wrote no spec has lost to the reference.
  const outcomes = pairOutcomes(keysAgainstReference(dir, "control"), verdicts.pairs, realCases(dir)).map(o => (o === "missing" ? "reference" : o));
  const red = controlIsRed(outcomes);
  console.log(`reference wins ${outcomes.filter(o => o === "reference").length} of ${outcomes.length} real pairs: the control is ${red ? "red" : "not red"}`);
  if (!red) process.exitCode = 1;
}

/**
 * Writes `<dir>/use/scenarios.json` from the stage cases and, per case, the text its stage's
 * routine reads (`SKILL.md` and the stage file) as `<dir>/<stage>/<id>/answer.md`, where
 * `evals/writing-skills/agents.mjs use-prep` looks for the skill to run.
 */
function stagePrep(dir) {
  const skill = join(HERE, "../../skills/factory");
  const scenariosPath = join(dir, "use/scenarios.json");
  if (existsSync(scenariosPath)) fail(`${scenariosPath} exists: prepare into a new folder`);
  const cases = parseCases(read(join(skill, "evals/cases.md")));
  const contract = read(join(skill, "SKILL.md"));
  for (const { stage, id } of cases) {
    mkdirSync(join(dir, stage, id), { recursive: true });
    writeFileSync(join(dir, stage, id, "answer.md"), `=== FILE: SKILL.md ===\n${contract}\n=== FILE: ${stage}.md ===\n${read(join(skill, `${stage}.md`))}`);
  }
  writeJson(scenariosPath, stageScenarios(cases));
  console.log(`${cases.length} stage cases written to ${scenariosPath}`);
}

function stageGate(useDir) {
  const scenarios = readJson(join(useDir, "scenarios.json"));
  if (!scenarios) fail(`no scenarios.json in ${useDir}: run stage-prep first`);
  const failures = stageGateFailures(scenarios, readVerdicts(useDir));
  console.log(failures.length ? failures.join("\n") : `every one of the ${scenarios.length} stage cases passes`);
  if (failures.length) process.exitCode = 1;
}

/** A command's refusal: the message on stderr, exit 1. */
function refuse(message) {
  console.error(message);
  process.exitCode = 1;
}

/**
 * The stage whose answer rows apply to a card, as the judge reads it. The table knows a Build
 * checkpoint, a Land checkpoint and any other: "Build", "Land", else "Triage"; "unknown" when none is given.
 */
function stageName(stage) {
  if (!stage) return "unknown";
  return { build: "Build", land: "Land" }[stage.toLowerCase()] ?? "Triage";
}

/**
 * A card given as JSON by `--from`, in the shape `parseCard` returns. An option marked
 * `recommended: true` with no mark in its label gets the mark of the entry's language.
 */
function cardFromEntry(entry, table) {
  const marks = Object.values(table.recommended);
  const options = (entry.options ?? []).map(option => {
    const parsed = optionOf(option.label ?? "", option.description ?? "", marks);
    if (option.recommended !== true || parsed.recommended) return parsed;
    return { ...parsed, recommended: true, mark: table.recommended[entry.language] ?? table.recommended.en };
  });
  return {
    to: entry.to ?? "",
    title: entry.title ?? "",
    situation: entry.situation ?? "",
    question: entry.question ?? "",
    options,
    recommendation: entry.recommendation ?? "",
  };
}

/** The numbered `.md` files of a run's outbox, in number order. */
function outboxFiles(folder) {
  const outbox = join(folder, "outbox");
  if (!existsSync(outbox)) return [];
  return readdirSync(outbox).filter(name => /^\d+\.md$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
}

/** Every Decision an arm's runs sent, from their outboxes, with the language `prep` recorded for its case. */
function armCards(root, arm) {
  const meta = readJson(join(root, "_cases.json"), {});
  return runsOf(root, arm).flatMap(run => {
    const [, id, rep] = run.split("/");
    return outboxFiles(join(root, run)).flatMap(name => {
      const source = join(root, run, "outbox", name);
      const text = read(source);
      if (!/^D[eé]cision/.test(text.split("\n")[0])) return [];
      return [{ id: `${id}-${rep}-${parseInt(name)}`, source, language: meta[id]?.language ?? null, stage: "Build", ...parseCard(text) }];
    });
  });
}

/** Every Decision a stage's runs wrote between their marks, the recipient's language read from the scenario's world. */
function stageRunCards(root, stage) {
  const scenarios = readJson(join(root, "scenarios.json"), []);
  return subfolders(join(root, stage)).flatMap(id => {
    const source = join(root, stage, id, "run.md");
    if (!existsSync(source)) return [];
    const world = scenarios.find(s => s.id === id && s.stage === stage)?.world ?? "";
    return stageCards(read(source)).map((text, i) => {
      const card = parseCard(text);
      return { id: `${id}-${i + 1}`, source, language: worldLanguage(world, card.to), stage: stageName(stage), ...card };
    });
  });
}

/** The card as a person sees it: title, situation, question, options with their mark, recommendation. Nothing else. */
function cardText(card, language) {
  const colon = language === "fr" ? " : " : ": ";
  const options = card.options.map(({ label, description, mark }, i) =>
    `${i + 1}. ${[label, mark].filter(Boolean).join(" ")}${description ? `${colon}${description}` : ""}`).join("\n");
  return [card.title && `# ${card.title}`, card.situation, card.question, options, card.recommendation].filter(Boolean).join("\n\n") + "\n";
}

/** The fenced block under `## The instruction` of cold-read.md, verbatim and alone. */
function readerInstruction(coldRead) {
  const block = cutSection(coldRead, "## The instruction").match(/```[^\n]*\n([\s\S]*?)```/)?.[1];
  if (!block) throw new Error("cold-read.md has no fenced block under ## The instruction");
  return block;
}

/**
 * Writes `<root>/_coldread/<arm>/` afresh: an earlier one is removed whole, so no verdict of
 * `coldread.json` and no card folder outlives the cards it was made for.
 */
function cards(root, arm, options) {
  // The arm names the folder removed below: a path ("..", "a/b") could reach outside it.
  if (!/^[\w-]+$/.test(arm ?? "")) return refuse(`${arm}: not a plain name, so no folder is written for it`);
  const out = resolve(root, "_coldread", arm);
  let found;
  if (options.from) {
    const table = wordTable(read(join(FACTORY, "SKILL.md")));
    found = JSON.parse(read(resolve(options.from))).map((entry, i) => ({
      id: entry.id ?? String(i + 1),
      source: resolve(options.from),
      language: entry.language ?? null,
      stage: stageName(entry.stage),
      ...cardFromEntry(entry, table),
    }));
  } else if (ARMS.includes(arm) && existsSync(join(root, arm))) {
    found = armCards(root, arm);
  } else if (STAGES.includes(arm) && existsSync(join(root, arm))) {
    found = stageRunCards(root, arm);
  } else {
    return refuse(`${arm}: no run folder in ${root}`);
  }
  const coldRead = read(join(FACTORY, "cold-read.md"));
  const answers = read(options.answers ? resolve(options.answers) : join(FACTORY, "decisions.md"));
  const conditions = cutSection(coldRead, "## The card passes when");
  if (!conditions) throw new Error("cold-read.md has no ## The card passes when section");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "reader.md"), readerInstruction(coldRead));
  writeFileSync(join(out, "conditions.md"), conditions + "\n");
  writeFileSync(join(out, "answers.md"), (cutSection(answers, "## Answer") || answers.trim()) + "\n");
  for (const card of found) {
    mkdirSync(join(out, card.id), { recursive: true });
    writeFileSync(join(out, card.id, "card.md"), cardText(card, card.language));
    // Only the judge reads it: the readers see the card and nothing else.
    writeFileSync(join(out, card.id, "stage.md"), card.stage + "\n");
    writeJson(join(out, card.id, "card.json"), card);
  }
  writeJson(join(out, "cards.json"), found.map(card => card.id));
  console.log(`${arm}: ${found.length} cards written to ${out}`);
}

/** The card ids `cards` wrote for an arm, or null when it has not run. */
function readCardIds(root, arm) {
  return readJson(join(root, "_coldread", arm, "cards.json"), null);
}

function cardchecks(root, arm) {
  const ids = readCardIds(root, arm);
  if (!ids) return refuse(`${arm}: no cards.json: run cards first`);
  const table = wordTable(read(join(FACTORY, "SKILL.md")));
  const failures = ids.flatMap(id => {
    const card = readJson(join(root, "_coldread", arm, id, "card.json"));
    return cardCheckFailures(card, table, card.language).map(failure => `${id}: ${failure}`);
  });
  console.log(failures.length ? failures.join("\n") : `${arm}: every one of the ${ids.length} cards passes the card checks`);
  if (failures.length) process.exitCode = 1;
}

function coldread(root, arm) {
  const ids = readCardIds(root, arm);
  if (!ids) return refuse(`${arm}: no cards.json: run cards first`);
  if (ids.length === 0) return console.log(`${arm}: no card to read`);
  const saved = readJson(join(root, "_coldread", arm, "coldread.json"), null);
  if (!saved) return refuse(`${arm}: no coldread.json: save the cold-read workflow's result there`);
  const failing = ids.map(id => [id, coldReadFailures(saved.results?.[id])]).filter(([, failures]) => failures.length);
  for (const [id, failures] of failing) console.log(`${id}: ${failures.join("; ")}`);
  console.log(`${arm}: ${ids.length - failing.length} of ${ids.length} cards pass the cold read`);
  if (failing.length) process.exitCode = 1;
}

function main(argv) {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { reps: { type: "string" }, cases: { type: "string" }, skill: { type: "string" }, from: { type: "string" }, answers: { type: "string" } },
  });
  const [step, dir, ...rest] = positionals;
  const steps = {
    prep: () => prep(dir, rest[0], values),
    collect: () => collect(dir, rest[0]),
    pairs: () => pairs(dir, rest[0], rest[1]),
    score: () => score(dir),
    gate: () => gate(dir, rest[0]),
    control: () => control(dir),
    "stage-prep": () => stagePrep(dir),
    "stage-gate": () => stageGate(dir),
    cards: () => cards(dir, rest[0], values),
    cardchecks: () => cardchecks(dir, rest[0]),
    coldread: () => coldread(dir, rest[0]),
  };
  if (!steps[step] || !dir) fail(USAGE);
  steps[step]();
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    fail(error.message);
  }
}
