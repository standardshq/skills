// Mechanical house-style checks: every rule a regex or a count can settle.
// Each check returns true (pass) or a short string saying what failed.

const FILE_MARK = /^=== FILE: (.+?) ===\s*$/gm;

/** Split the model's answer into { path: content }. No marker means one SKILL.md. */
export function parseFiles(output) {
  const marks = [...output.matchAll(FILE_MARK)];
  if (marks.length === 0) return { 'SKILL.md': output.trim() };
  const files = {};
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index : output.length;
    files[m[1].trim()] = output.slice(m.index + m[0].length, end).trim();
  });
  return files;
}

function splitFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return null;
  const keys = [], values = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z-]+):\s*(.*)$/);
    if (kv) { keys.push(kv[1]); values[kv[1]] = kv[2].replace(/^["']|["']$/g, ''); }
    else if (line.trim()) keys.push(`?${line}`);
  }
  return { keys, values, body: m[2] };
}

/** Body prose: fenced code, tables and TO CONFIRM marks removed. */
function proseLines(body) {
  const lines = [];
  let fenced = false;
  for (const line of body.split('\n')) {
    if (/^\s*```/.test(line)) { fenced = !fenced; continue; }
    if (fenced || /^\s*\|/.test(line) || line.includes('TO CONFIRM')) continue;
    // Inline code is not prose: `a != b` holds no exclamation.
    lines.push(line.replace(/`[^`]*`/g, '`code`'));
  }
  return lines;
}

function longestFence(body) {
  let longest = 0, current = -1;
  for (const line of body.split('\n')) {
    if (/^\s*```/.test(line)) { if (current >= 0) { longest = Math.max(longest, current); current = -1; } else current = 0; }
    else if (current >= 0) current++;
  }
  return longest;
}

const TYPOGRAPHY = [
  ['em or en dash', /[—–]/],
  ['exclamation mark', /!(?!\[)/],
  ['question mark', /\?/],
  ['contraction', /\b[A-Za-z]+'(t|re|ll|ve|m|d)\b/],
  ['latin abbreviation', /\b(e\.g|i\.e|etc)\b/],
  ['emoji or symbol', /[\u{1F300}-\u{1FAFF}☀-➿]/u],
  ['curly quote', /[“”‘’]/],
  ['shouted keyword', /\b(MUST|NEVER|ALWAYS|IMPORTANT|CRITICAL|WARNING|NOTE)\b/],
  ['please', /\bplease\b/i],
  ['reminder phrase', /\b(ensure|make sure|be sure|remember to|note that|keep in mind|in order to)\b/i],
];
const GENERIC_HEADING = /^#+ (Overview|Introduction|When to use|Purpose|Summary|Examples?|Best practices|Guidelines|Instructions|Workflow|Checklist|Tips|Conclusion|Usage|Prerequisites|Quick start)\s*$/im;
const FRENCH = /\b(le|la|les|des|une|est|pour|dans|avec|sur|qui|pas|ne|du|au)\b/gi;

export const CHECKS = {
  frontmatter_keys: ({ fm }) => fm && fm.keys.join(',') === 'name,description' || `keys: ${fm ? fm.keys.join(',') : 'no frontmatter'}`,
  name_format: ({ fm }) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm?.values.name ?? '') && fm.values.name.length <= 64 || `name: ${fm?.values.name}`,
  name_gerund: ({ fm }) => /^[a-z]+ing-/.test(fm?.values.name ?? '') || `name: ${fm?.values.name}`,
  description_use_when: ({ fm }) => /\bUse when\b/.test(fm?.values.description ?? '') || 'no "Use when"',
  description_triggers_early: ({ fm }) => (fm?.values.description ?? '').slice(0, 160).includes('Use when') || '"Use when" not in the first 160 characters',
  description_length: ({ fm }) => { const n = (fm?.values.description ?? '').length; return n > 0 && n <= 1024 || `${n} characters`; },
  description_no_pronoun: ({ fm }) => !/\b(you|your|I|we|our)\b/.test(fm?.values.description ?? '') || 'pronoun in description',
  single_h1_first: ({ body }) => {
    const first = body.split('\n').find(l => l.trim());
    return /^# \S/.test(first ?? '') && (body.match(/^# \S/gm) ?? []).length === 1 || `first line: ${first?.slice(0, 40)}`;
  },
  headings_shape: ({ body }) => {
    const bad = (body.match(/^#{1,6} .+$/gm) ?? []).filter(h => /^####/.test(h) || h.replace(/^#+ (\d+\. )?/, '').split(/\s+/).length > 8 || /[.:;!?]$/.test(h));
    return bad.length === 0 || `bad heading: ${bad[0]}`;
  },
  no_generic_heading: ({ body }) => !GENERIC_HEADING.test(body) || `generic heading: ${body.match(GENERIC_HEADING)[0]}`,
  no_self_description: ({ body }) => !/\bThis skill (is|does|will|helps|provides|covers|describes)\b/.test(body) || '"This skill ..."',
  typography: ({ prose }) => {
    const hit = TYPOGRAPHY.find(([, re]) => re.test(prose));
    return !hit || hit[0];
  },
  done_when: ({ body }) => /\*Done when\*/.test(body) || 'no *Done when*',
  no_record_link: ({ all }) => !/\]\(stndrds:/.test(all) || 'link to a workspace record',
  wrap_100: ({ proseList }) => {
    const lines = proseList.filter(l => l.trim());
    const long = lines.filter(l => l.length > 100).length;
    return lines.length > 0 && long / lines.length <= 0.1 || `${long} of ${lines.length} prose lines over 100 columns`;
  },
  english: ({ prose }) => {
    const words = prose.split(/\s+/).length;
    const french = (prose.match(FRENCH) ?? []).length;
    return french / words < 0.03 || `${french} French stopwords in ${words} words`;
  },
  no_long_code_in_body: ({ body }) => { const n = longestFence(body); return n <= 15 || `a ${n}-line code block in the body`; },
  no_client_token: ({ all, tokens }) => {
    const hit = tokens.find(t => all.toLowerCase().includes(t.toLowerCase()));
    return !hit || `client token: ${hit}`;
  },
};

// The checks that read a body: on an answer of several files they run on each file. The
// others read the frontmatter or the whole answer and run once, on SKILL.md.
const BODY_CHECKS = new Set(['single_h1_first', 'headings_shape', 'no_generic_heading', 'no_self_description', 'typography', 'done_when', 'wrap_100', 'english', 'no_long_code_in_body']);

function context(text, all, tokens) {
  const fm = splitFrontmatter(text);
  const body = fm ? fm.body : text;
  const proseList = proseLines(body);
  return { fm, body, proseList, prose: proseList.join('\n'), all, tokens };
}

/**
 * Run every check on a parsed answer. Returns { passed, failed: {id: reason}, score }.
 * A file other than SKILL.md is graded by the body checks alone, a failure of which is
 * keyed `<id>@<path>`; the score is over every check run.
 */
export function runChecks(files, clientTokens = []) {
  const all = Object.values(files).join('\n');
  const failed = {};
  const run = (checks, ctx, suffix = '') => {
    for (const [id, check] of checks) {
      const result = check(ctx);
      if (result !== true) failed[id + suffix] = String(result);
    }
    return checks.length;
  };
  const entries = Object.entries(CHECKS);
  let total = run(entries, context(files['SKILL.md'] ?? '', all, clientTokens));
  for (const [path, text] of Object.entries(files)) {
    if (path !== 'SKILL.md') total += run(entries.filter(([id]) => BODY_CHECKS.has(id)), context(text, all, clientTokens), `@${path}`);
  }
  return { failed, score: (total - Object.keys(failed).length) / total };
}
