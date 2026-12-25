// Puts the review's result on the commit, checks every rule again, and merges exactly that commit.
import { all, api, checkRunsOfSameChange, readFacts, report, required } from "./github.mjs";
import { blockers, labelsToAdd, parseVerdict, reviewCheck } from "./rules.mjs";

const number = Number(required("NUMBER"));
const sha = required("SHA");
const verdict = parseVerdict(JSON.parse(required("VERDICT")));
const facts = await readFacts(number);

// Read before this review is put on the commit, so that a label counts as settled only by an earlier one.
const earlierRuns = await checkRunsOfSameChange(number, sha);

const list = (/** @type {string} */ title, /** @type {string[]} */ items) =>
  items.length === 0 ? "" : `\n\n**${title}**\n${items.map((item) => `- ${item}`).join("\n")}`;

await api("check-runs", {
  method: "POST",
  body: {
    name: reviewCheck,
    head_sha: sha,
    status: "completed",
    conclusion: verdict.blocking.length === 0 ? "success" : "failure",
    output: {
      title: verdict.blocking.length === 0 ? "Nothing blocking" : `${verdict.blocking.length} blocking`,
      summary: [
        verdict.summary,
        list("Blocking", verdict.blocking),
        list("For Deniz", verdict.needsHuman),
        list("To check on the simulator", verdict.needsSimulator),
      ]
        .join("")
        .slice(0, 60_000),
    },
  },
});

/** @returns {Promise<string[]>} */
async function reasonsToStop() {
  if (facts.pull.head.sha !== sha) return ["a newer commit arrived"];
  if (verdict.blocking.length > 0) return [`${reviewCheck} found something blocking`];
  const events = await all(`issues/${number}/events`);
  const labels = labelsToAdd(verdict, events, earlierRuns);
  if (labels.length > 0) {
    await api(`issues/${number}/labels`, { method: "POST", body: { labels } });
    return [`${reviewCheck} asked for a check, so it now has the label ${labels.join(" and ")}`];
  }
  return blockers(facts);
}

const reasons = await reasonsToStop();
if (reasons.length > 0) {
  report(`#${number} is not merged: ${reasons.join("; ")}.`);
} else {
  await api(`pulls/${number}/merge`, {
    method: "PUT",
    body: { sha, merge_method: "squash", commit_title: `${facts.pull.title} (#${number})` },
  });
  report(`#${number} is merged at ${sha}.`);

  // GitHub starts no push workflows for a merge made with the workflow's own token, so main's checks are started here.
  await api("actions/workflows/ci.yml/dispatches", { method: "POST", body: { ref: "main" } });
  report("The checks on main have been started.");
}
