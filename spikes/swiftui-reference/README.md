# Edition reference (SwiftUI)

Throwaway native reference for spike 000, criterion P4: the lead story's article view built in SwiftUI with the same fonts, sizes, colours and Dynamic Type caps as `spikes/edition-spike`, so the two can be compared by eye on the same phone. See docs/spikes/000-results.md.

Build and install (signing team as in the Expo spike):

```bash
xcodebuild -project EditionReference.xcodeproj -scheme EditionReference -configuration Release -destination id=<device-udid> -allowProvisioningUpdates build
```

Fonts in `EditionReference/Fonts/` are copied from the Expo spike's `@expo-google-fonts` packages (SIL Open Font License).
