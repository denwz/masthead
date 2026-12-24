// The rules of the Automatic merge workflow (docs/05-agentic-development.md §5), free of I/O.

export const reviewCheck = "claude-review";
export const humanLabel = "needs-human";
export const simulatorLabel = "needs-simulator";

/** GitHub shows this workflow's own jobs on a pull request when a label or draft change starts it. */
const ownJobPrefix = "auto-merge:";

/** @param {string} pattern */
function toRegExp(pattern) {
  const source = pattern
    .replace(/[.+^${}()|[\]\\?]/g, "\\$&")
    .replace(/^\*\*\//, "(?:.+/)?")
    .replace(/\*/g, "[^/]*")
    .replace(/\/$/, "/.+");
  return new RegExp(`^${source}$`, "i");
}

/** @param {string} text */
export function parseAlwaysWait(text) {
  const patterns = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
  if (patterns.length === 0) {
    throw new Error("The always-wait list is empty, so nothing can be merged by it.");
  }
  return patterns;
}

/**
 * @param {string[]} files
 * @param {string[]} patterns
 */
export function filesThatWait(files, patterns) {
  const expressions = patterns.map(toRegExp);
  return files.filter((file) => expressions.some((expression) => expression.test(file)));
}

/**
 * Every reason this commit may not be merged; an empty list means it may, once claude-review has passed.
 *
 * @param {{
 *   repository: string,
 *   pull: { state: string, draft: boolean, base: { ref: string }, head: { repo: { full_name: string } | null }, labels: { name: string }[] },
 *   pauseIssues: number[],
 *   upToDate: boolean,
 *   waitingFiles: string[],
 *   checkRuns: { name: string, status: string, conclusion: string | null, app: { slug: string }, check_suite: { id: number } }[],
 *   statuses: { context: string, state: string }[],
 *   ciRuns: { conclusion: string | null, check_suite_id: number }[],
 * }} facts
 */
export function blockers(facts) {
  const { pull, repository } = facts;
  // GitHub sometimes starts ci.yml twice for one commit, and the second run cancels the first. A cancelled run says
  // nothing about the commit; another one still has to pass.
  const ciRuns = facts.ciRuns.filter((run) => run.conclusion !== "cancelled");
  const cancelled = facts.ciRuns.filter((run) => run.conclusion === "cancelled").map((run) => run.check_suite_id);
  const checkRuns = facts.checkRuns.filter((run) => !cancelled.includes(run.check_suite.id));
  const reasons = [];

  if (pull.state !== "open") reasons.push("it is not open");
  if (pull.draft) reasons.push("it is a draft");
  if (pull.base.ref !== "main") reasons.push(`it merges into ${pull.base.ref}, not main`);
  if (pull.head.repo?.full_name !== repository) reasons.push("it comes from a fork");
  for (const name of [humanLabel, simulatorLabel]) {
    if (pull.labels.some((label) => label.name === name)) reasons.push(`it has the ${name} label`);
  }
  if (facts.pauseIssues.length > 0) {
    reasons.push(`merging is paused by ${facts.pauseIssues.map((number) => `#${number}`).join(", ")}`);
  }
  if (!facts.upToDate) reasons.push("its branch is not up to date with main");
  if (facts.waitingFiles.length > 0) reasons.push(`always waits for Deniz: ${facts.waitingFiles.join(", ")}`);

  // A check named "check" can be made by anything that can write checks, so it counts only when it belongs to a
  // run of ci.yml that GitHub Actions started for this commit's pull request.
  const fromActions = checkRuns.filter((run) => run.app.slug === "github-actions");
  const ciSuites = new Set(ciRuns.map((run) => run.check_suite_id));
  const ciPassed = ciRuns.length > 0 && ciRuns.every((run) => run.conclusion === "success");
  const checkPassed = fromActions.some(
    (run) => run.name === "check" && run.conclusion === "success" && ciSuites.has(run.check_suite.id),
  );
  if (!ciPassed || !checkPassed) reasons.push("check is not green on this commit");

  if (fromActions.some((run) => run.name === reviewCheck && run.conclusion === "failure")) {
    reasons.push(`${reviewCheck} found something blocking in this commit`);
  }

  for (const run of checkRuns) {
    if (run.name === reviewCheck || run.name.startsWith(ownJobPrefix)) continue;
    if (!["success", "neutral", "skipped"].includes(run.conclusion ?? "")) reasons.push(`${run.name} is not green`);
  }
  for (const status of facts.statuses) {
    if (status.state !== "success") reasons.push(`${status.context} is not green`);
  }
  return reasons;
}

/**
 * The labels this review asks for and that aren't settled for this change yet. needs-human is settled when it came
 * off after an earlier review of the change, so Deniz has seen what that review asked. needs-simulator is settled
 * when it came off after the checks of the change began. That can't show which commit was open on the simulator, so
 * whoever takes the label off compares that first (docs/05 §5).
 *
 * @param {{ needsHuman: string[], needsSimulator: string[] }} verdict
 * @param {{ event: string, created_at: string, label?: { name: string } }[]} events
 * @param {{ name: string, app: { slug: string }, started_at: string | null, completed_at: string | null }[]} checkRuns those of every commit that makes the same change
 */
export function labelsToAdd(verdict, events, checkRuns) {
  const fromActions = checkRuns.filter((run) => run.app.slug === "github-actions");
  const reviewed = fromActions.filter((run) => run.name === reviewCheck).map((run) => run.completed_at);
  const checked = fromActions.filter((run) => run.name === "check").map((run) => run.started_at);

  const cameOffAfter = (/** @type {string} */ label, /** @type {(string | null)[]} */ times) =>
    events.some(
      (event) =>
        event.event === "unlabeled" &&
        event.label?.name === label &&
        times.some((time) => time !== null && Date.parse(event.created_at) > Date.parse(time)),
    );

  const labels = [];
  if (verdict.needsHuman.length > 0 && !cameOffAfter(humanLabel, reviewed)) labels.push(humanLabel);
  if (verdict.needsSimulator.length > 0 && !cameOffAfter(simulatorLabel, checked)) labels.push(simulatorLabel);
  return labels;
}

const isTextList = (/** @type {unknown} */ value) =>
  Array.isArray(value) && value.every((item) => typeof item === "string" && item !== "");

/**
 * @param {unknown} value
 * @returns {{ summary: string, blocking: string[], needsHuman: string[], needsSimulator: string[] }}
 */
export function parseVerdict(value) {
  const verdict = /** @type {Record<string, unknown> | null | undefined} */ (value);
  if (
    typeof verdict?.summary !== "string" ||
    verdict.summary === "" ||
    !isTextList(verdict.blocking) ||
    !isTextList(verdict.needsHuman) ||
    !isTextList(verdict.needsSimulator)
  ) {
    throw new Error("The review did not return a complete verdict, so it counts as no review.");
  }
  return /** @type {{ summary: string, blocking: string[], needsHuman: string[], needsSimulator: string[] }} */ (value);
}
