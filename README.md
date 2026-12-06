# Masthead (working name)

Your own newspaper: a calm, finite daily edition built from the sources and subjects you choose.

Start here:
1. [Vision](docs/00-vision.md)
2. [Principles and tenets](docs/01-principles.md)
3. [Product spec](docs/02-product-spec.md)
4. [Architecture](docs/03-architecture.md)
5. [Design direction](docs/04-design-direction.md)
6. [Agentic development playbook](docs/05-agentic-development.md)

## Decisions
- [ADR 0001](docs/adr/0001-record-decisions.md) Record decisions as ADRs
- [ADR 0002](docs/adr/0002-use-expo-react-native.md) Expo client (accepted after the [M0 spike](docs/specs/000-m0-performance-spike.md); older iPhones checked through TestFlight)

## Prerequisites
- **Xcode** (latest, from the App Store), then `sudo xcode-select -s /Applications/Xcode.app` and open it once to install the iOS simulator. Needed for simulator, Instruments and builds.
- **Node.js 24** (the version in `.nvmrc`), **pnpm 11**, **watchman** (`brew install watchman`), **CocoaPods** (`brew install cocoapods`).
- **Maestro** for end-to-end flows: `brew tap mobile-dev-inc/tap`, `brew trust --formula mobile-dev-inc/tap/maestro`, then `brew install mobile-dev-inc/tap/maestro`. Use the full name: plain `brew install maestro` installs an unrelated app.
- A physical iPhone (and an iPad) for performance measurements. Older iPhones are covered by TestFlight testers (ADR 0002).
- A paid Apple Developer Program membership and an Expo account before the first TestFlight build (the free team cannot upload to TestFlight).

## Getting started
```bash
pnpm install
pnpm check        # typecheck, lint and test every package
pnpm reader:ios   # build the reader and open it on the iOS simulator
```
The reader opens on the type specimen, every type role from `packages/ui`, until M1's edition replaces it. `pnpm reader:web` runs it in a browser, `pnpm budget` checks the iOS bundle size, and `pnpm e2e` runs the Maestro flows against a simulator build.

If `pod install` fails with `Unicode Normalization not appropriate for ASCII-8BIT`, the shell isn't using UTF-8: run `export LANG=en_US.UTF-8` first.
