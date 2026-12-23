# Agentic development playbook

How we build Slowpaper with Claude Code without producing AI slop. Read this before starting any session.

## 1. The core idea

An agent is a fast, capable engineer with no memory between sessions and a context window that degrades as it fills. So:

1. **Write things down.** Decisions live in docs, specs and ADRs, not in chat history.
2. **Give it a check it can run.** Every task ends with something that passes or fails: tests, typecheck, a Maestro flow, a screenshot comparison.
3. **Make the hard rules mechanical.** Anything that must never happen is a hook, a lint rule, a CI check or a permission deny rule, not a sentence in a prompt.
4. **Small, finished slices.** One feature slice per session, one PR per slice.
5. **An agent never merges its own work.** Safe changes are merged by a workflow after a separate review (§5). You review and merge the rest.

## 2. The lifecycle of a feature

```
Idea ─► Spec ─► Design ─► Plan ─► Build (TDD) ─► Verify ─► Review ─► Merge ─► Release notes
```

| Step | Who / how | Output |
|---|---|---|
| **Spec** | You + Claude in a planning session. Use `docs/specs/_template.md`. | `docs/specs/NNN-feature.md` with user story, acceptance criteria, out-of-scope, states, tenet check. |
| **Design** | Figma or a coded prototype. | Linked screens incl. empty/error/offline/Dynamic Type/dark. |
| **Plan** | Claude in **Plan mode**, reading the spec. | A step list with files to touch and tests to write, approved by you before code. |
| **Build** | Fresh session, on its own branch/worktree. Tests first for logic. | Code + tests, small commits. |
| **Verify** | Claude runs `pnpm check` (typecheck, lint, unit), Maestro flows, and screenshots on simulator. | Evidence in the PR: test output, screenshots/recording. |
| **Review** | A second review pass from a fresh context (`/code-review`), then `claude-review` for safe changes, or you for the rest. | Comments resolved. |
| **Merge** | The Automatic merge workflow for safe changes, you for the rest (§5). Always a squash-merge. | Changelog entry in "Corrections & Amendments" voice if user-facing. |

Rules of thumb:
- **New session per task.** Do not let one conversation sprawl across features. Use `/clear` between unrelated tasks.
- **Plan mode before any change touching more than ~3 files.**
- **Parallel work = git worktrees**, one session each, never two agents on the same files.
- **If the agent gets it wrong twice, stop and fix the spec or the context**, rather than arguing in chat.

## 3. The "No AI slop" standard

A PR is rejected if it contains any of these:

**Code**
- Abstractions with one caller "for future flexibility". Interfaces nobody implements twice.
- Comments that restate the code, or narrate the change ("// updated to use X").
- Dead code, commented-out code, unused exports, `TODO` without a ticket link.
- Swallowed errors (`catch {}`), silent fallbacks that hide failures.
- `any`, non-null assertions without a reason, disabled lint rules without a reason.
- Tests that only assert mocks were called, or snapshot tests of everything.
- New dependencies without a line in the PR explaining why.

**UI and copy**
- Hard-coded colours, sizes or fonts; only design tokens.
- Placeholder copy (lorem, "Welcome to our app!", "Oops! Something went wrong").
- Generic AI aesthetics: gradients, glassmorphism, emoji in UI, drop shadows everywhere, rounded-everything cards. We are a newspaper.
- Missing states: every screen has loading, empty, error, offline.
- Unverified on device: UI PRs need a simulator screenshot at default and largest Dynamic Type, light and dark.

**Docs**
- Padding, hedging, marketing tone. Short, specific, true.

## 4. Repository and folder structure

Monorepo with **pnpm workspaces + Turborepo**.

```
masthead/
├── CLAUDE.md                  # short, always-loaded agent context (≤ ~150 lines)
├── README.md
├── CONTRIBUTING.md
├── docs/
│   ├── 00-vision.md
│   ├── 01-principles.md
│   ├── 02-product-spec.md
│   ├── 03-architecture.md
│   ├── 04-design-direction.md
│   ├── 05-agentic-development.md
│   ├── adr/                   # Architecture Decision Records: 0001-use-expo.md ...
│   ├── specs/                 # one file per feature: 001-starter-papers.md ...
│   └── design/                # exported frames, links, token docs
├── apps/
│   └── reader/                # Expo app → iOS, iPadOS, Android, Web
│       ├── app/               # Expo Router routes (screens only, thin)
│       ├── features/          # feature folders: edition/, article/, editor/, letters/ ...
│       │   └── edition/       #   components/, hooks/, store.ts, edition.test.tsx
│       ├── lib/               # app-level infra: api client, storage, analytics
│       └── e2e/               # Maestro flows
├── services/
│   ├── api/                   # Hono HTTP API
│   ├── ingest/                # feed fetching, normalizing, dedupe, clustering
│   └── edition/               # edition builder (uses packages/core)
├── packages/
│   ├── core/                  # domain types + pure edition logic (no I/O)
│   ├── ui/                    # design system: tokens/, typography/, components/
│   ├── db/                    # Drizzle schema, migrations, seeds
│   └── config/                # shared tsconfig, eslint, prettier
├── .claude/
│   ├── settings.json          # permissions + hooks (committed)
│   ├── commands/              # project slash commands: /spec, /plan-feature, /verify
│   ├── agents/                # subagents: design-reviewer, tenet-reviewer
│   └── skills/                # e.g. "add-a-source", "new-screen" procedures
├── .github/
│   ├── workflows/ci.yml
│   ├── pull_request_template.md
│   └── ISSUE_TEMPLATE/
└── turbo.json / pnpm-workspace.yaml / package.json
```

Conventions:
- **Feature folders**, not type folders. Everything for "edition" lives together.
- `app/` route files stay thin: compose feature components, no logic.
- `packages/core` imports nothing from apps or services. Enforced by lint (dependency-cruiser or eslint boundaries).
- `services/edition` may not import analytics code. Enforced by lint **and** DB role.
- Tests live next to the code they test (`*.test.ts`).

## 5. Git workflow

- **Trunk-based.** `main` is always releasable: every change goes through a PR with CI green, and history stays linear.
- **Short-lived branches**, merged within 1–3 days: `feat/012-clip-share`, `fix/edition-offline-images`, `chore/upgrade-expo`, `docs/adr-0003-db`. Spec number in the name when there is one.
- **Conventional Commits**: `feat(edition): add end-of-edition page`, `fix(ingest): honour ETag`, `docs(spec): 004 rules`. Scopes = folder names.
- **Small commits** that each build; the PR is squash-merged with a clean title.
- **PRs are small** (aim < 400 changed lines excl. generated). Each PR links its spec, lists acceptance criteria ticked, includes screenshots for UI, and explains any new dependency.
- **Releases**: tag `vX.Y.Z` on main → EAS build → TestFlight. JS-only fixes may ship via EAS Update; native changes always via a store build.
- Agents never push to `main`, never force-push shared branches, and never merge a pull request themselves.

### Automatic merging

The **Automatic merge** workflow (`.github/workflows/auto-merge.yml`) merges a pull request without you. It runs from `main` and is off unless the repository variable `AUTO_MERGE` is `on`. It merges only when all of this is true for the newest commit, and it merges exactly that commit:

1. The branch is up to date with `main`, and `check` and every other check on the commit are green. `check` counts only when it comes from a run of `ci.yml` on GitHub Actions.
2. `claude-review` found nothing blocking. It is a separate Claude that didn't write the code, sees the change only as text and has no tools. It runs last, when everything else is already true.
3. No file on [`.github/always-wait.txt`](../.github/always-wait.txt) changed. The list is read from `main`. No label, comment or approval changes this: you merge those by hand.
4. It is not a draft and not from a fork, it has no `needs-human` label, and no open issue has the `pause` label.

After a merge, the workflow starts the checks on `main` itself, because GitHub doesn't start them for a merge made by a workflow. Each run's summary page says why every open pull request was merged or waits.

What agents do:
- Put safe and always-wait changes in separate pull requests. One always-wait file makes the whole pull request wait.
- Add `needs-human` when a change needs a check on the simulator or an iPhone, until that check has passed, and when it needs your eyes without being on the list: design picks, privacy and legal text, and anything that costs money or reaches people outside. `claude-review` adds it too when it sees one, and asks once per commit.
- Bring the branch up to date with `main` when another merge has left it behind.
- Never remove `needs-human`, close a `pause` issue or take its label off, change `AUTO_MERGE`, or report a check result themselves.

To stop it: open an issue with the label `pause`, or delete the `AUTO_MERGE` variable (Settings → Secrets and variables → Actions → Variables).

What the workflow can't enforce: agents use your GitHub account, so GitHub can't tell them from you. That they don't merge, push to `main`, remove `needs-human` or lift a pause rests on the rules above. Whether a change is a design pick, costs money or needs a phone is a judgement by the agent and `claude-review`, and either can miss one.

## 6. Claude Code setup for this repo

**`CLAUDE.md`** — short and universally true: what the product is (2 lines), the tenets (1 line each), commands, folder map, the slop rules in brief, and pointers to docs. Long procedures go into skills, not CLAUDE.md.

**Hooks** (`.claude/settings.json`):
- After edits: run prettier + eslint on changed files.
- Before commit / at stop: `pnpm typecheck` and affected tests.
- Block writes to `.env*` and anything matching secret patterns.

**Permissions**: allow `pnpm`, `git` read commands, test runners, simulator tools; ask for `git push`, installs and migrations; deny force-push and `rm -rf` outside the repo.

**Project commands** (`.claude/commands/`):
- `/spec <idea>` → drafts `docs/specs/NNN-*.md` from the template, asks clarifying questions.
- `/plan-feature <spec>` → Plan mode, outputs a step plan and test list.
- `/verify` → typecheck, lint, unit, Maestro, screenshots; reports pass/fail with evidence.

**Subagents** (`.claude/agents/`):
- `tenet-reviewer`: checks a diff against `01-principles.md` (e.g. any engagement signal reaching ranking? any unlabelled AI text? any notification?).
- `design-reviewer`: checks UI diffs against tokens, states, Dynamic Type, accessibility, and slop list.

**MCP / tools worth connecting**: Figma (design context), the iOS simulator (screenshots and taps for verification), GitHub (`gh`), Sentry (later).

**Set up in the repo**:
- The Expo plugin (`.claude/settings.json`): Expo and EAS skills, and Expo's MCP server for builds, logs and TestFlight feedback. Once per machine, run `claude plugin install expo@claude-plugins-official`, then sign in to Expo with `/mcp`. Install it for the user, not the project: a project install only covers one checkout, so new worktrees would miss it. Submitting a build to a store with EAS asks first.
- Maestro's MCP server (`.mcp.json`): lets Claude inspect the simulator and write and run flows. Claude Code asks you to approve it the first time.
- The `react-native-best-practices` skill (`.claude/skills/`), copied from Callstack: measuring and fixing slow rendering, start-up and bundle size.

## 7. Definition of Done

- [ ] Meets every acceptance criterion in the spec
- [ ] Tests written and passing; logic in `packages/core` has full branch coverage
- [ ] Typecheck and lint clean
- [ ] All states designed and implemented (loading/empty/error/offline)
- [ ] Verified on iPhone simulator: light/dark, default and largest Dynamic Type, VoiceOver labels
- [ ] Performance: no dropped frames on scroll in a release build; no new jank in profiler
- [ ] Tenet check passed (no engagement → ranking, no new notifications, finite surfaces)
- [ ] Docs/spec updated if behaviour changed; ADR if a decision changed
- [ ] Reviewed: by `claude-review` for a safe change, by you for the rest
