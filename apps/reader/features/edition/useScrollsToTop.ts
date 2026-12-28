import { useEffect, useState } from "react";

import { useIsFocused } from "../app-shell/Router";

/** Longer than a screen takes to close, and than iOS takes to act on a tap on the status bar. */
export const backInFrontMs = 1000;

/**
 * Whether a tap on the status bar sends the paper to its top: only once it has been in front for a moment. On an iPad
 * iOS also counts a tap just under the status bar, where the way back from a story is, and acts on it when the story
 * has closed. The paper would leave the place the reader comes back to.
 */
export function useScrollsToTop(): boolean {
  const isInFront = useIsFocused();
  const [isSettled, setIsSettled] = useState(true);
  if (!isInFront && isSettled) {
    setIsSettled(false);
  }
  useEffect(() => {
    if (!isInFront) {
      return undefined;
    }
    const timer = setTimeout(() => setIsSettled(true), backInFrontMs);
    return () => clearTimeout(timer);
  }, [isInFront]);
  return isSettled;
}
