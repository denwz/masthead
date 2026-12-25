// Asks a separate Claude to review one commit. Claude gets the change as text and has no tools, so nothing written
// in a pull request can make it run a command, read the secret or reach the network.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { changedFiles, git } from "./git.mjs";
import { report, required, setOutput } from "./github.mjs";
import { parseVerdict } from "./rules.mjs";

/** About 200,000 tokens. A larger change is for a person, not cut short. */
const largestMaterial = 800_000;

const schema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    blocking: { type: "array", items: { type: "string" } },
    needsHuman: { type: "array", items: { type: "string" } },
    needsSimulator: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "blocking", "needsHuman", "needsSimulator"],
  additionalProperties: false,
};

/** @param {string} sha */
function collectMaterial(sha) {
  const files = changedFiles(sha);
  const numbers = git("diff", "--numstat", "--no-renames", "-z", `origin/main...${sha}`).split("\0").filter(Boolean);
  const binary = numbers.filter((line) => line.startsWith("-\t-\t")).map((line) => line.split("\t")[2]);
  const present = new Set(git("ls-tree", "-r", "--name-only", "-z", sha).split("\0"));
  const contents = files
    .filter((file) => present.has(file) && !binary.includes(file))
    .map((file) => `=== ${file} after the change ===\n${git("show", `${sha}:${file}`)}`);
  const text = [
    `=== commit messages ===\n${git("log", "--format=%B", `origin/main..${sha}`)}`,
    `=== diff ===\n${git("diff", "--no-renames", "--no-ext-diff", "--no-textconv", `origin/main...${sha}`)}`,
    ...contents,
  ].join("\n\n");
  return { text, binary };
}

/** @param {string} material */
function askClaude(material) {
  const fence = randomUUID();
  const rules = ["CLAUDE.md", "docs/01-principles.md", "docs/05-agentic-development.md"]
    .map((file) => `=== ${file} ===\n${readFileSync(file, "utf8")}`)
    .join("\n\n");
  const instructions = readFileSync(path.join(import.meta.dirname, "review-prompt.md"), "utf8");
  const run = spawnSync(
    "claude",
    [
      "--print",
      ...["--model", "claude-opus-5-6"],
      ...["--effort", "high"],
      ...["--tools", ""],
      ...["--setting-sources", ""],
      "--strict-mcp-config",
      "--disable-slash-commands",
      "--no-session-persistence",
      ...["--system-prompt", `${instructions}\n\nThe project's rules, from main:\n\n${rules}`],
      ...["--output-format", "json"],
      ...["--json-schema", JSON.stringify(schema)],
    ],
    {
      // An empty folder, so no file of the repository is loaded as instructions.
      cwd: mkdtempSync(path.join(tmpdir(), "claude-review-")),
      input: `The change to review is between the two lines that say ${fence}.\n${fence}\n${material}\n${fence}\n`,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(`Claude stopped with status ${run.status}: ${run.stderr}${run.stdout}`);
  const answer = JSON.parse(run.stdout);
  if (answer.is_error) throw new Error(`Claude could not review: ${answer.result}`);
  return parseVerdict(answer.structured_output);
}

const sha = required("SHA");
git("fetch", "--quiet", "origin", "+refs/heads/main:refs/remotes/origin/main", sha);
const { text, binary } = collectMaterial(sha);

const verdict =
  text.length > largestMaterial
    ? {
        summary: "Not reviewed.",
        blocking: ["The change is too large to review in one piece. Split it."],
        needsHuman: [],
        needsSimulator: [],
      }
    : askClaude(text);
if (binary.length > 0) verdict.needsHuman.push(`Look at the files a text review can't read: ${binary.join(", ")}`);

report(
  `${verdict.blocking.length} blocking, ${verdict.needsHuman.length} for Deniz, ` +
    `${verdict.needsSimulator.length} for the simulator, on ${sha}.`,
);
setOutput("verdict", JSON.stringify(verdict));
