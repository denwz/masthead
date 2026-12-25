# 001 — Monorepo, CI and the type system package

Status: Shipped (denwx/masthead#1, merged 6 Dec 2026)
Milestone: M0
Design: docs/04-design-direction.md; tokens and type roles as proven in the M0 spike (docs/spikes/000-results.md, "Patterns worth carrying into packages/ui")

## Why
Every M1 feature needs somewhere to live and a check that tells an agent whether it is done. Today the repo has docs and a throwaway spike, `pnpm check` does not exist, and `/verify` has had to skip it. This spec builds the workspace from docs/05-agentic-development.md §4, the CI that guards `main`, and `packages/ui`, the only source of colours, fonts and sizes, carried over from the spike. It serves no reader journey directly; it is what lets J1 and J2 be built and verified.

## What to build
1. **Workspace.** pnpm workspaces + Turborepo at the repo root, Node 24 LTS pinned (`.nvmrc`, `engines`), pnpm pinned (`packageManager`). Workspaces: `apps/*`, `packages/*`, `services/*`. `spikes/` stays outside the workspace and keeps its own npm install.
2. **`packages/config`.** Shared TypeScript config (strict, `noUncheckedIndexedAccess`, no `any`), ESLint flat config and Prettier config. Every other package extends these.
3. **`packages/ui`.** Moved from `spikes/edition-spike/src/design/Tokens.ts` and cleaned up:
   - Palettes for the day and night editions (`paper`, `ink`, `muted`, `rule`, `accent`, `imageWash`) and `usePalette()`.
   - Type roles (`masthead`, `headline`, `standfirst`, `body`, `utility`, `caption`…), type scale, spacing, reading measure, tablet breakpoint.
   - Dynamic Type limits per role (`maxTextScale`) and the single-column threshold (`singleColumnFontScale`).
   - The bundled font files and one `useEditionFonts()` hook that loads them.
   - A `Type` text component that takes a role and applies font, size, line height, colour and its scale limit, so screens never set those by hand. A `Rule` component for hairline and heavy rules.
   - Unit tests for anything with logic (role resolution, scale limits).
4. **`apps/reader`.** A new Expo app (SDK 58, New Architecture, Expo Router, TypeScript), bundle ID `app.masthead.reader`, iPhone and iPad, light and dark. Folders as in §4: `app/` (thin routes), `features/`, `lib/`, `e2e/`. Its one screen is the **type specimen**: every type role in `packages/ui`, set in real sample copy, in both palettes. It shows that the app, the fonts and the tokens are wired together, and it is the screen design reviews tokens on. M1's first spec replaces it as the home route.
5. **Boundaries in lint.**
   - `packages/ui` and `packages/config` import nothing from `apps/` or `services/`.
   - Nothing imports from `spikes/`.
   - In `apps/`, colour literals, numeric `fontSize`/`lineHeight` and `fontFamily` strings fail lint: they come from `packages/ui`.
   - The rule that `services/edition` may not import analytics code is added by the spec that creates `services/edition`.
6. **Root commands.** `pnpm check` (typecheck, lint, unit tests across the workspace, through Turborepo), `pnpm reader:ios`, `pnpm reader:web`, `pnpm budget`, `pnpm e2e`. CLAUDE.md's Commands line is updated to match, and its Layout list gains `packages/config`.
7. **Bundle budget.** `pnpm budget` runs `expo export --platform ios` for `apps/reader` and fails if the Hermes bytecode is over the limit in ADR 0002, condition 5: 3 MB at first, the same measure as the spike's P7, and 2.6 MiB since 25 December 2026.
8. **End-to-end.** One Maestro flow in `apps/reader/e2e/` that launches the app on the simulator and checks the type specimen shows the masthead and every role. `pnpm e2e` runs it.
9. **CI.** `.github/workflows/ci.yml` on every pull request and on push to `main`: frozen install, `pnpm check`, `pnpm budget`, and an `expo export --platform web` build. Turborepo cache between runs. Maestro is not in CI yet (it needs a macOS runner); it runs locally through `/verify`.
10. **Claude Code hooks** from docs/05-agentic-development.md §6: Prettier and ESLint on each file an edit changes, and a workspace typecheck when Claude stops.

## Acceptance criteria
- [x] Given a fresh clone with Node 24 and pnpm, when I run `pnpm install` then `pnpm check`, then both succeed.
- [x] Given `apps/reader`, when I run `pnpm reader:ios`, then the type specimen opens on the iPhone simulator, and `pnpm reader:web` opens it in a browser.
- [x] Given the type specimen, when the simulator switches between light and dark, then every role uses the matching palette with no screen-level colour code.
- [x] Given the largest accessibility text size, when the type specimen is shown, then body text scales fully, display roles stop at their `maxTextScale`, and no glyph is clipped.
- [x] Given a file in `apps/reader` with `color: "#000"`, `fontSize: 17` or `fontFamily: "Newsreader_700Bold"`, when I run `pnpm check`, then lint fails and names the rule.
- [x] Given a file in `packages/ui` that imports from `apps/` or `spikes/`, when I run `pnpm check`, then lint fails.
- [x] Given `apps/reader`, when I run `pnpm budget`, then it prints the Hermes bytecode size and passes under 3 MB; given a bundle over 3 MB, it fails.
- [x] Given a pull request, when CI runs, then install, `pnpm check`, `pnpm budget` and the web export all run and the workflow is green.
- [x] Given the iPhone simulator, when I run `pnpm e2e`, then the Maestro flow passes.
- [x] Given `packages/ui`, when tests run, then role resolution and scale limits are covered for every role.
- [x] Given the spike, when I search `apps/` and `packages/`, then nothing imports from `spikes/`, and the spike still builds on its own.

## States
The type specimen is a developer screen, but it follows the rules:
- **Loading:** paper colour only until fonts load; no system-font flash.
- **Error:** if a font fails to load, a plain message in the system font names the font that failed.
- **Empty / Offline:** not applicable; everything is bundled.
- **Largest Dynamic Type:** checked by an acceptance criterion above.
- **Dark:** checked by an acceptance criterion above.
- **VoiceOver order:** each role is read as its name followed by its sample.

## Out of scope
- `packages/core`, `packages/db` and `services/*`. Each is created by the first spec that needs it: core with the edition layout logic in M1, db and ingest with the feed-quality work. Creating them empty now would be speculative.
- EAS Build, TestFlight and the TestFlight diagnostics screen (ADR 0002, condition 1). These need a paid Apple Developer Program membership.
- Sentry, PostHog, Supabase.
- Edition, article and onboarding screens.
- Branch protection on GitHub (a repository setting the owner turns on).

## Tenet check
- Does anything here use engagement for selection? No. There is no selection.
- Does it add a notification, badge, or infinite surface? No.
- Does it delay the first story? Not directly. Font loading is the start-up cost it introduces, and it is the same four faces the spike measured at about 330 ms cold start (P3).
- Performance risk? The 3 MB bundle budget starts here and is enforced in CI from the first pull request.

## Decisions (6 Dec 2026)
1. **GitHub repository:** private `denwx/masthead`, added as `origin`. `main` was pushed once to seed it; after that it changes only through pull requests.
2. **Home route:** the type specimen, until M1's edition spec replaces it.
3. **Test runner:** Jest (jest-expo) with React Native Testing Library everywhere, `packages/ui` included. Amended 13 Dec 2026 by spec 002, decision 5: backend packages use Node's built-in test runner.
4. **Bundle ID:** `app.masthead.reader` for now. Revisit before M1's first TestFlight upload if the product name changes. (Changed to `app.slowpaper.reader` with the name, 20 Dec 2026.)
