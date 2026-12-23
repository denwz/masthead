import { execFileSync } from "node:child_process";

/** @param {string[]} args */
export function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

/** Both names of a moved file count, so moving a file out of an always-wait folder is still seen.
 * @param {string} sha */
export function changedFiles(sha) {
  return git("diff", "--name-only", "--no-renames", "-z", `origin/main...${sha}`).split("\0").filter(Boolean);
}

/** @param {string} sha */
export function isUpToDate(sha) {
  return git("merge-base", "origin/main", sha) === git("rev-parse", "origin/main");
}
