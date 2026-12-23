// The rules of the Automatic merge workflow (docs/05-agentic-development.md §5), free of I/O.

export const reviewCheck = "claude-review";
export const humanLabel = "needs-human";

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
  const { pull, repository, checkRuns, ciRuns } = facts;
  const reasons = [];

  if (pull.state !== "open") reasons.push("it is not open");
  if (pull.draft) reasons.push("it is a draft");
  if (pull.base.ref !== "main") reasons.push(`it merges into ${pull.base.ref}, not main`);
  if (pull.head.repo?.full_name !== repository) reasons.push("it comes from a fork");
  if (pull.labels.some((label) => label.name === humanLabel)) reasons.push(`it has the ${humanLabel} label`);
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
 * Whether needs-human was taken off after an earlier review of this same commit, so what that review asked for is
 * settled and isn't asked again.
 *
 * @param {{ event: string, created_at: string, label?: { name: string } }[]} events
 * @param {{ name: string, app: { slug: string }, completed_at: string | null }[]} checkRuns
 */
export function humanHasCleared(events, checkRuns) {
  const reviewed = checkRuns
    .filter((run) => run.name === reviewCheck && run.app.slug === "github-actions" && run.completed_at)
    .map((run) => Date.parse(/** @type {string} */ (run.completed_at)));
  return events.some(
    (event) =>
      event.event === "unlabeled" &&
      event.label?.name === humanLabel &&
      reviewed.some((time) => Date.parse(event.created_at) > time),
  );
}

const isTextList = (/** @type {unknown} */ value) =>
  Array.isArray(value) && value.every((item) => typeof item === "string" && item !== "");

/**
 * @param {unknown} value
 * @returns {{ summary: string, blocking: string[], needsHuman: string[] }}
 */
export function parseVerdict(value) {
  const verdict = /** @type {Record<string, unknown> | null | undefined} */ (value);
  if (
    typeof verdict?.summary !== "string" ||
    verdict.summary === "" ||
    !isTextList(verdict.blocking) ||
    !isTextList(verdict.needsHuman)
  ) {
    throw new Error("The review did not return a complete verdict, so it counts as no review.");
  }
  return /** @type {{ summary: string, blocking: string[], needsHuman: string[] }} */ (value);
}
