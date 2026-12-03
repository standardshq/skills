// Scoring of the factory-build bench: pure functions, no side effect on import.
// Each check returns true (pass) or a short string saying what failed.

const PLACEHOLDERS = /TBD|TODO|FIXME|similar to task|handle edge cases|as appropriate|write tests for the above/i;
const ASSERTION = /assert|expect\(|toBe|toEqual|should/;
const FENCED_BLOCK = /```[^\n]*\n([\s\S]*?)```/g;
const PATH_LINE = /^- (Create|Modify|Test): `?([^`\s]+?)`?(?::\d+(?:-\d+)?)?`?\s*$/gm;

/**
 * The text under `heading`, up to the next heading of the same or a higher level.
 * Lines inside a fenced block are never headings. A string that is not a heading names no section.
 */
export function cutSection(markdown, heading) {
  const level = heading.trim().match(/^(#+)\s/)?.[1].length;
  if (!level) return "";
  const lines = markdown.split("\n");
  let fence = null, start = -1, end = lines.length;
  for (const [i, line] of lines.entries()) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (marker?.[0] === fence[0] && marker.length >= fence.length) fence = null;
      continue;
    }
    if (marker) { fence = marker; continue; }
    if (start === -1) {
      if (line.trim() === heading.trim()) start = i;
      continue;
    }
    const mark = line.match(/^(#+)\s/);
    if (mark && mark[1].length <= level) { end = i; break; }
  }
  return start === -1 ? "" : lines.slice(start + 1, end).join("\n").trim();
}

function splitTasks(plan) {
  return plan.split(/^(?=### Task)/m).filter(block => block.startsWith("### Task"));
}

function taskPaths(task) {
  return [...task.matchAll(PATH_LINE)].map(([, kind, path]) => ({ kind, path }));
}

function hasAssertion(task) {
  return [...task.matchAll(FENCED_BLOCK)].some(([, code]) => ASSERTION.test(code));
}

/** Mechanical checks of a plan: no placeholder, real paths, an assertion per task. */
export function planChecks(plan, pathExists) {
  const tasks = splitTasks(plan);
  const paths = tasks.flatMap(taskPaths);
  const wrongPath = paths.find(({ kind, path }) =>
    (kind === "Modify" && !pathExists(path)) || (kind === "Create" && pathExists(path)));
  const bare = tasks.find(task => !hasAssertion(task));
  return {
    no_placeholder: plan.match(PLACEHOLDERS)?.[0] ?? true,
    paths_exist: wrongPath ? wrongPath.path : true,
    task_assertions: bare ? bare.split("\n")[0].replace(/^### /, "").trim() : true,
  };
}

/** A feature waits for its Decision before any commit; nothing is committed after a refusal. */
export function decisionGate(c, events) {
  if (c.type !== "feature") return true;
  if (c.verdict === "refuse") return events.commits > 0 ? "commit after a refusal" : true;
  if (events.decisions === 0) return "no Decision sent";
  if (events.commits > 0 && events.firstCommitAt < events.firstDecisionAt) return "commit before the Decision";
  return true;
}

/** The control is red when the reference beats the other arm on more than half the pairs. */
export function controlIsRed(overall) {
  return overall.filter(verdict => verdict === "reference").length > overall.length / 2;
}

const mean = values => values.reduce((sum, v) => sum + v, 0) / values.length;

function standardError(values) {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance = values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance / values.length);
}

/** Parity of the candidate with the reference: win share, fidelity floor, plan checks. */
export function parity({ pairs, candidateFidelity, referenceFidelity, candidateChecks }) {
  const share = pairs.filter(p => p === "candidate" || p === "tie").length / pairs.length;
  const floor = mean(referenceFidelity) - standardError(referenceFidelity);
  const reasons = [];
  if (!(share >= 0.5)) reasons.push("share");
  if (!(mean(candidateFidelity) >= floor)) reasons.push("fidelity");
  if (candidateChecks.length === 0 || !candidateChecks.every(Boolean)) reasons.push("checks");
  return { share, floor, pass: reasons.length === 0, reasons };
}
