// Holds skills/factory to account: every rule kept, no dangling pointer, less to read per stage.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(HERE, "../../skills/factory");

const REPLACED_SKILLS = [
  "curating-requests", "deciding-issues", "designing-issues", "diagnosing-bugs",
  "executing-issues", "implement", "landing-pull-requests", "operating-the-factory",
  "pr", "previewing-features", "screening-issues", "setting-up-the-factory",
  "tdd", "triaging-issues", "watching-the-factory", "working-on-issues",
];

// Lines each routine reads today at 1a5ddaa; the new count must stay strictly below.
const BUDGETS = { intake: 733, triage: 1033, build: 645, land: 852, watch: 575 };

// A capitalised stem (AGENTS.md, README.md) names a file of the repository the skill works in.
const REPOSITORY_FILE = /^[A-Z][A-Z_]*\.md$/;

const collapse = (text) => text.replace(/\s+/g, " ");

export function checkRules(rules, read) {
  const failures = [];
  for (const { id, file, phrase } of rules) {
    const text = read(file);
    if (text === null) failures.push(`${id}: ${file} does not exist`);
    else if (!collapse(text).includes(collapse(phrase))) failures.push(`${id}: phrase absent from ${file}`);
  }
  return failures;
}

export function checkPointers(files) {
  const failures = [];
  for (const [name, text] of Object.entries(files)) {
    const backticked = new Set([...text.matchAll(/`([^`\s]+)`/g)].map((match) => match[1]));
    for (const skill of REPLACED_SKILLS) {
      if (backticked.has(skill)) failures.push(`${name}: names the replaced skill ${skill}`);
    }
    for (const [, target] of text.matchAll(/`([^`/\s]+\.md)`/g)) {
      if (REPOSITORY_FILE.test(target) && target !== "SKILL.md") continue;
      if (!(target in files)) failures.push(`${name}: points at ${target}, which does not exist`);
    }
  }
  return failures;
}

const countLines = (text = "") => text.split("\n").length;

export function readingLoad(files) {
  const shared = countLines(files["SKILL.md"]);
  return Object.entries(BUDGETS).flatMap(([stage, budget]) => {
    const lines = shared + countLines(files[`${stage}.md`]);
    return lines < budget ? [] : [`${stage}: ${lines} lines, budget below ${budget}`];
  });
}

function readSkill(dir) {
  return Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => [f, readFileSync(join(dir, f), "utf8")]));
}

function main() {
  const rules = JSON.parse(readFileSync(join(HERE, "rules.json"), "utf8"));
  const exists = existsSync(SKILL_DIR);
  const files = exists ? readSkill(SKILL_DIR) : {};
  const read = (file) => files[file] ?? null;
  const failures = [...checkRules(rules, read), ...(exists ? [...checkPointers(files), ...readingLoad(files)] : ["skills/factory does not exist"])];
  for (const line of failures) console.log(line);
  process.exit(failures.length ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
