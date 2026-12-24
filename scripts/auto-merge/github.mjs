import { appendFileSync } from "node:fs";
import { changedFiles, changeOf, git, isUpToDate } from "./git.mjs";
import { filesThatWait, parseAlwaysWait } from "./rules.mjs";

/** @param {string} name */
export function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

export const repository = required("GITHUB_REPOSITORY");

/**
 * @param {string} path
 * @param {{ method?: string, body?: unknown }} [options]
 */
export async function api(path, { method = "GET", body } = {}) {
  const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${required("GITHUB_TOKEN")}`,
      "x-github-api-version": "2022-11-28",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${method} ${path}: ${text}`);
  return text === "" ? null : JSON.parse(text);
}

/**
 * Every page of a list.
 *
 * @param {string} path
 * @param {string} [key] the field that holds the list, when the answer isn't the list itself
 */
export async function all(path, key) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const answer = await api(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    const list = key ? answer[key] : answer;
    items.push(...list);
    if (list.length < 100) return items;
  }
}

/** Everything the rules need to know about a pull request's newest commit, read afresh from GitHub and main.
 * @param {number} number */
export async function readFacts(number) {
  const pull = await api(`pulls/${number}`);
  const sha = pull.head.sha;
  const [pauseIssues, checkRuns, status, ciRuns] = await Promise.all([
    all("issues?labels=pause&state=open"),
    all(`commits/${sha}/check-runs?filter=latest`, "check_runs"),
    all(`commits/${sha}/status`, "statuses"),
    all(`actions/workflows/ci.yml/runs?event=pull_request&head_sha=${sha}`, "workflow_runs"),
  ]);
  git("fetch", "--quiet", "origin", "+refs/heads/main:refs/remotes/origin/main", sha);
  const patterns = parseAlwaysWait(git("show", "origin/main:.github/always-wait.txt"));
  return {
    repository,
    pull,
    pauseIssues: pauseIssues.map((issue) => issue.number),
    upToDate: isUpToDate(sha),
    waitingFiles: filesThatWait(changedFiles(sha), patterns),
    checkRuns,
    statuses: status,
    ciRuns,
  };
}

/** The check runs of every commit of the pull request that makes the same change as this one.
 * @param {number} number
 * @param {string} sha */
export async function checkRunsOfSameChange(number, sha) {
  const change = changeOf(sha);
  const commits = (await all(`pulls/${number}/commits`)).map((commit) => commit.sha);
  const same = commits.filter((commit) => changeOf(commit) === change);
  const runs = await Promise.all(same.map((commit) => all(`commits/${commit}/check-runs?filter=latest`, "check_runs")));
  return runs.flat();
}

/** Writes to the run's log and its summary page.
 * @param {string} line */
export function report(line) {
  console.log(line);
  appendFileSync(required("GITHUB_STEP_SUMMARY"), `${line}\n\n`);
}

/**
 * @param {string} name
 * @param {string | number} value one line
 */
export function setOutput(name, value) {
  appendFileSync(required("GITHUB_OUTPUT"), `${name}=${value}\n`);
}
