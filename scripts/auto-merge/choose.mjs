// Picks the oldest open pull request that is ready for its review, and says why each of the others waits.
import { all, readFacts, report, repository, setOutput } from "./github.mjs";
import { blockers } from "./rules.mjs";

const pulls = await all("pulls?state=open&sort=created&direction=asc");
let chosen = false;

for (const { number, head } of pulls) {
  // The rules refuse a fork too. Leaving it out here means its commits are never even fetched.
  if (head.repo?.full_name !== repository) {
    report(`#${number} waits: it comes from a fork.`);
    continue;
  }
  const facts = await readFacts(number);
  const reasons = blockers(facts);
  if (reasons.length > 0) {
    report(`#${number} waits: ${reasons.join("; ")}.`);
  } else if (chosen) {
    report(`#${number} is ready and waits for its turn.`);
  } else {
    chosen = true;
    report(`#${number} is ready for ${facts.pull.head.sha} to be reviewed.`);
    setOutput("number", number);
    setOutput("sha", facts.pull.head.sha);
  }
}
if (pulls.length === 0) report("No open pull requests.");
