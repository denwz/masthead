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
- **Node.js LTS** (22 or 24; avoid odd-numbered releases), **pnpm**, **watchman** (`brew install watchman`).
- A physical iPhone (and an iPad) for performance measurements. Older iPhones are covered by TestFlight testers (ADR 0002).
- A paid Apple Developer Program membership and an Expo account before the first TestFlight build (the free team cannot upload to TestFlight).
