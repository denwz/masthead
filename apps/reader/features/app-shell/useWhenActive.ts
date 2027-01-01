import { useEffect, useEffectEvent } from "react";
import { AppState } from "react-native";

/**
 * Does something when the reader has this screen in front of them: as it opens, when `about` changes, and each time
 * they come back to the app. Not while iOS runs the app in the background, where nobody has seen anything yet.
 */
export function useWhenActive(work: () => void, about: string | boolean = ""): void {
  const onActive = useEffectEvent(work);
  useEffect(() => {
    if (AppState.currentState === "active") {
      onActive();
    }
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        onActive();
      }
    });
    return () => subscription.remove();
  }, [about]);
}
