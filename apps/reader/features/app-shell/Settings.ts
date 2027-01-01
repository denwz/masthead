import { Linking } from "react-native";

/** The app's own page in iOS's Settings, where a permission can be given after a no. */
export function openSettings(): void {
  Linking.openSettings().catch((cause: unknown) => {
    console.error("The Settings app could not be opened", cause);
  });
}
