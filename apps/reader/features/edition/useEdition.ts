import { useEffect, useState } from "react";
import { AppState } from "react-native";

import type { EditionBundle } from "@slowpaper/core";

import { type EditionDependencies, type EditionState, openEdition, refreshSaved } from "./OpenEdition";
import { prefetchImages } from "./PrefetchImages";
import { onOpenTodaysEdition } from "./TodaysEdition";

/** How often a reader waiting for today's paper, offline or because it is late, is checked on. */
export const notArrivedRetryMs = 30_000;

/** Runs once the screen is idle; where there is no idle callback (Safari, tests), after the current frame. */
function whenIdle(work: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const handle = requestIdleCallback(work);
    return () => cancelIdleCallback(handle);
  }
  const timer = setTimeout(work, 0);
  return () => clearTimeout(timer);
}

/** Keeps an Edition's images for offline once the screen is idle, so it never competes with the first frame. */
function prefetchWhenIdle(bundle: EditionBundle, deps: EditionDependencies): () => void {
  return whenIdle(() => {
    prefetchImages(bundle, deps.prefetch, deps.note).catch((cause: unknown) => {
      deps.log("Keeping the Edition's images for offline failed", cause);
    });
  });
}

/** Today's Edition for the screen, and a way to try again after the presses jam. */
export function useEdition(dependencies: () => EditionDependencies): {
  state: EditionState;
  retry: () => void;
} {
  const [state, setState] = useState<EditionState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const cancels: (() => void)[] = [];
    async function load(): Promise<void> {
      const deps = dependencies();
      try {
        const opened = await openEdition(deps);
        if (!isCurrent) {
          return;
        }
        setState(opened.state);
        if (opened.state.kind === "ready") {
          cancels.push(prefetchWhenIdle(opened.state.bundle, deps));
        }
        if (opened.refreshAfter !== null) {
          const shown = opened.refreshAfter;
          const refreshed = await refreshSaved(deps, shown);
          if (!isCurrent) {
            return;
          }
          if (refreshed.network === "offline") {
            setState({ kind: "ready", bundle: shown, notice: "offline" });
          }
          if (refreshed.saved !== null) {
            cancels.push(prefetchWhenIdle(refreshed.saved, deps));
          }
        }
      } catch (cause) {
        deps.log("Opening the Edition failed", cause);
        if (isCurrent) {
          setState({ kind: "error" });
        }
      }
    }
    load();
    return () => {
      isCurrent = false;
      cancels.forEach((cancel) => cancel());
    };
  }, [attempt, dependencies]);

  // While today's paper has not arrived, offline or because it is late, look again when the app comes
  // back to the foreground and every so often, without flashing the loading state.
  const isWaiting = state.kind === "notArrived" || (state.kind === "ready" && state.notice === "late");
  useEffect(() => {
    if (!isWaiting) {
      return undefined;
    }
    const lookAgain = (): void => setAttempt((previous) => previous + 1);
    const timer = setInterval(lookAgain, notArrivedRetryMs);
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState === "active") {
        lookAgain();
      }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [isWaiting]);

  // While the first Edition is still loading, it is today's already.
  const isLoading = state.kind === "loading";
  useEffect(
    () => (isLoading ? undefined : onOpenTodaysEdition(() => setAttempt((previous) => previous + 1))),
    [isLoading],
  );

  return {
    state,
    retry: () => {
      setState({ kind: "loading" });
      setAttempt((previous) => previous + 1);
    },
  };
}
