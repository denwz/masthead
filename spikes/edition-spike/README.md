# Edition spike (M0, throwaway)

Prototype for [spec 000](../../docs/specs/000-m0-performance-spike.md). Results: [docs/spikes/000-results.md](../../docs/spikes/000-results.md).
Never imported by `apps/` or `services/`.

## Run

```bash
npm install
npx expo start --ios      # opens in Expo Go on the iOS simulator
npx expo start --web      # web check (P6)
npx tsc --noEmit && npx expo lint
```

Performance numbers (P1–P3) only count from a release build on a physical, older iPhone:

```bash
brew install cocoapods
npx expo run:ios --configuration Release --device
```

## What's here

- `src/app/index.tsx`: the edition (FlashList of layout rows), phone and iPad grid
- `src/app/article/[id].tsx`: article view with the iOS zoom transition target
- `src/app/type-lab.tsx`: typographic probes (justification, small caps, figures, ligatures, drop cap)
- `src/edition/Layout.ts`: deterministic edition → rows layout
- `src/design/Tokens.ts`: palettes, type roles, scale and text-scaling limits
