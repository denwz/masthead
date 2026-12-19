import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Whether the reader has asked for less motion, kept up to date while the app runs. */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (isCurrent) {
          setReduceMotion(enabled);
        }
      },
      (cause: unknown) => console.error("Could not read the Reduce Motion setting", cause),
    );
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {
      isCurrent = false;
      subscription.remove();
    };
  }, []);
  return reduceMotion;
}
