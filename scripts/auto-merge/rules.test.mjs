import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { blockers, filesThatWait, labelsToAdd, parseAlwaysWait, parseVerdict } from "./rules.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const patterns = parseAlwaysWait(readFileSync(path.join(root, ".github/always-wait.txt"), "utf8"));

describe("the always-wait list", () => {
  it("names only paths that exist, so a renamed folder doesn't silently stop waiting", () => {
    const missing = patterns.filter((pattern) => !pattern.includes("*") && !existsSync(path.join(root, pattern)));
    assert.deepEqual(missing, []);
  });

  for (const file of [
    "packages/db/migrations/0001_first.sql",
    "packages/db/supabase/dispatch.sql",
    "packages/db/src/Migrate.ts",
    "packages/core/bench/Bench.ts",
    "docs/01-principles.md",
    "docs/05-agentic-development.md",
    "apps/reader/app.json",
    "apps/reader/app.config.ts",
    "apps/reader/eas.json",
    "apps/reader/features/notification/MorningNotification.ts",
    ".github/always-wait.txt",
    ".github/workflows/ci.yml",
    ".claude/settings.json",
    "CLAUDE.md",
    "apps/reader/claude.md",
    ".mcp.json",
    "apps/reader/.mcp.json",
    "scripts/auto-merge/rules.mjs",
    "package.json",
    "packages/new/package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    ".npmrc",
    ".pnpmfile.mjs",
    "apps/reader/eslint.config.js",
    "apps/reader/jest.config.ts",
    "apps/reader/tsconfig.json",
    "turbo.json",
    "apps/site/content/index.html",
    "apps/site/src/Pages.ts",
    "apps/reader/features/about/PrivacyScreen.tsx",
    "apps/reader/app/privacy/index.tsx",
    "docs/privacy-policy.md",
    "LICENSE",
  ]) {
    it(`holds back ${file}`, () => assert.deepEqual(filesThatWait([file], patterns), [file]));
  }

  it("lets the rest through", () => {
    const safe = [
      "README.md",
      "docs/00-vision.md",
      "docs/spikes/000-results.md",
      "docs/specs/012-new.md",
      "docs/adr/0009-new.md",
      "docs/06-launch-plan.md",
      "packages/core/src/Scoring.ts",
      "services/ingest/seed/Sources.ts",
      "packages/db/src/Schema.ts",
      "packages/ui/src/tokens/Palette.ts",
      "services/ingest/src/Pass.ts",
      "services/edition/src/Deliver.ts",
      "apps/reader/modules/slowpaper-metrics/ios/SlowpaperMetrics.podspec",
      "apps/site/src/Styles.ts",
      "apps/reader/app/index.tsx",
      "apps/reader/features/edit/Private.test.tsx",
      "apps/reader/features/edition/Words.ts",
      "packages/ui/src/components/edition/StoryRow.tsx",
    ];
    assert.deepEqual(filesThatWait(safe, patterns), []);
  });

  it("refuses an empty list", () => {
    assert.throws(() => parseAlwaysWait("# only a comment\n\n"), /empty/);
  });
});

const actions = { slug: "github-actions" };
const check = {
  name: "check",
  status: "completed",
  conclusion: "success",
  app: actions,
  check_suite: { id: 7 },
};

const ready = {
  repository: "denwz/masthead",
  pull: {
    state: "open",
    draft: false,
    base: { ref: "main" },
    head: { repo: { full_name: "denwz/masthead" } },
    labels: [{ name: "documentation" }],
  },
  pauseIssues: [],
  upToDate: true,
  waitingFiles: [],
  checkRuns: [check],
  statuses: [],
  ciRuns: [{ conclusion: "success", check_suite_id: 7 }],
};

describe("blockers", () => {
  it("finds none when every rule holds", () => assert.deepEqual(blockers(ready), []));

  const pull = (/** @type {object} */ change) => ({ pull: { ...ready.pull, ...change } });
  /** @type {[string, object, RegExp][]} */
  const cases = [
    ["a closed pull request", pull({ state: "closed" }), /not open/],
    ["a draft", pull({ draft: true }), /draft/],
    ["another base branch", pull({ base: { ref: "other" } }), /not main/],
    ["a fork", pull({ head: { repo: { full_name: "someone/masthead" } } }), /fork/],
    ["a fork that was deleted", pull({ head: { repo: null } }), /fork/],
    ["needs-human", pull({ labels: [{ name: "needs-human" }] }), /needs-human/],
    ["needs-simulator", pull({ labels: [{ name: "needs-simulator" }] }), /needs-simulator/],
    ["an open pause issue", { pauseIssues: [12] }, /paused by #12/],
    ["a branch behind main", { upToDate: false }, /up to date/],
    ["an always-wait file", { waitingFiles: ["CLAUDE.md"] }, /always waits for Deniz: CLAUDE\.md/],
    ["no checks yet", { checkRuns: [], ciRuns: [] }, /check is not green/],
    ["a failed check", { checkRuns: [{ ...check, conclusion: "failure" }] }, /check is not green/],
    ["a skipped check", { checkRuns: [{ ...check, conclusion: "skipped" }] }, /check is not green/],
    ["a check from another app", { checkRuns: [{ ...check, app: { slug: "claude" } }] }, /check is not green/],
    ["a check from another workflow", { checkRuns: [{ ...check, check_suite: { id: 8 } }] }, /check is not green/],
    [
      "one failed run of ci.yml beside a green one",
      { ciRuns: [...ready.ciRuns, { conclusion: "failure", check_suite_id: 9 }] },
      /check is not green/,
    ],
    ["another test job that failed", { checkRuns: [check, { ...check, name: "e2e", conclusion: "failure" }] }, /e2e/],
    ["another test job still running", { checkRuns: [check, { ...check, name: "e2e", conclusion: null }] }, /e2e/],
    ["a pending commit status", { statuses: [{ context: "deploy", state: "pending" }] }, /deploy/],
    [
      "an earlier review that found something",
      { checkRuns: [check, { ...check, name: "claude-review", conclusion: "failure" }] },
      /claude-review found something/,
    ],
  ];
  for (const [name, change, reason] of cases) {
    it(`stops ${name}`, () => assert.match(blockers({ ...ready, ...change }).join("\n"), reason));
  }

  const cancelledRun = { conclusion: "cancelled", check_suite_id: 9 };
  const cancelledCheck = { ...check, conclusion: "cancelled", check_suite: { id: 9 } };

  it("looks past a cancelled run of ci.yml beside a green one", () => {
    const facts = { ciRuns: [cancelledRun, ...ready.ciRuns], checkRuns: [cancelledCheck, check] };
    assert.deepEqual(blockers({ ...ready, ...facts }), []);
  });

  it("stops a commit whose only run of ci.yml was cancelled", () => {
    const facts = { ciRuns: [cancelledRun], checkRuns: [cancelledCheck] };
    assert.match(blockers({ ...ready, ...facts }).join("\n"), /check is not green/);
  });

  it("ignores this workflow's own jobs", () => {
    const own = { ...check, name: "auto-merge: choose", status: "in_progress", conclusion: null };
    assert.deepEqual(blockers({ ...ready, checkRuns: [check, own] }), []);
  });
});

describe("labelsToAdd", () => {
  const checked = { ...check, started_at: "2026-12-23T11:30:00Z", completed_at: "2026-12-23T11:35:00Z" };
  const review = {
    name: "claude-review",
    app: actions,
    started_at: "2026-12-23T12:00:00Z",
    completed_at: "2026-12-23T12:00:00Z",
  };
  const removed = (/** @type {string} */ time, /** @type {string} */ name) => ({
    event: "unlabeled",
    created_at: time,
    label: { name },
  });
  const forHuman = { needsHuman: ["A new screen."], needsSimulator: [] };
  const forSimulator = { needsHuman: [], needsSimulator: ["Open the shelf."] };

  it("adds nothing when the review asks for nothing", () => {
    assert.deepEqual(labelsToAdd({ needsHuman: [], needsSimulator: [] }, [], [checked]), []);
  });
  it("adds both labels when both are asked for", () => {
    const both = { ...forHuman, needsSimulator: forSimulator.needsSimulator };
    assert.deepEqual(labelsToAdd(both, [], [checked]), ["needs-human", "needs-simulator"]);
  });

  /** @type {[string, typeof forHuman, ReturnType<typeof removed>[], (typeof review)[], string[]][]} */
  const cases = [
    [
      "doesn't ask Deniz again once the label came off after a review of this commit",
      forHuman,
      [removed("2026-12-23T13:00:00Z", "needs-human")],
      [checked, review],
      [],
    ],
    [
      "asks Deniz when the label came off before the review could say why",
      forHuman,
      [removed("2026-12-23T11:45:00Z", "needs-human")],
      [checked, review],
      ["needs-human"],
    ],
    [
      "asks Deniz for a commit that was never reviewed",
      forHuman,
      [removed("2026-12-23T13:00:00Z", "needs-human")],
      [checked],
      ["needs-human"],
    ],
    [
      "doesn't take needs-simulator coming off as Deniz's answer",
      forHuman,
      [removed("2026-12-23T13:00:00Z", "needs-simulator")],
      [checked, review],
      ["needs-human"],
    ],
    [
      "accepts a simulator check made on this commit before its review",
      forSimulator,
      [removed("2026-12-23T11:45:00Z", "needs-simulator")],
      [checked],
      [],
    ],
    [
      "asks again when the simulator check was made on an older commit",
      forSimulator,
      [removed("2026-12-23T11:00:00Z", "needs-simulator")],
      [checked],
      ["needs-simulator"],
    ],
    [
      "doesn't trust a check from another app for the time",
      forSimulator,
      [removed("2026-12-23T11:45:00Z", "needs-simulator")],
      [{ ...checked, app: { slug: "claude" } }],
      ["needs-simulator"],
    ],
  ];
  for (const [name, verdict, events, runs, labels] of cases) {
    it(name, () => assert.deepEqual(labelsToAdd(verdict, events, runs), labels));
  }
});

describe("parseVerdict", () => {
  it("accepts a complete verdict", () => {
    const verdict = { summary: "Fine.", blocking: [], needsHuman: ["A new screen."], needsSimulator: [] };
    assert.deepEqual(parseVerdict(verdict), verdict);
  });
  for (const value of [
    undefined,
    null,
    {},
    { summary: "Fine.", blocking: [] },
    { summary: "Fine.", blocking: [], needsHuman: [] },
    { summary: "", blocking: [], needsHuman: [], needsSimulator: [] },
  ]) {
    it(`refuses ${JSON.stringify(value)}`, () => assert.throws(() => parseVerdict(value), /no review/));
  }
});
