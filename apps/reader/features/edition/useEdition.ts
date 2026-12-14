import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { editionSource } from "./EditionSource";
import { type EditionDependencies, type EditionState, openEdition, refreshSaved } from "./OpenEdition";
import { savedEditionStore } from "./SavedEdition";

function log(message: string, cause?: unknown): void {
  console.error(message, ...(cause === undefined ? [] : [cause]));
}

function note(message: string, cause?: unknown): void {
  console.info(message, ...(cause === undefined ? [] : [cause]));
}

/** How often a reader waiting for today's paper offline is checked on, while the app is open. */
export const notArrivedRetryMs = 30_000;

function liveDependencies(): EditionDependencies {
  return { store: savedEditionStore, fetchEdition: editionSource(), now: Date.now(), log, note };
}

/** Today's Edition for the screen, and a way to try again after the presses jam. */
export function useEdition(dependencies: () => EditionDependencies = liveDependencies): {
  state: EditionState;
  retry: () => void;
} {
  const [state, setState] = useState<EditionState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    async function load(): Promise<void> {
      const deps = dependencies();
      try {
        const opened = await openEdition(deps);
        if (!isCurrent) {
          return;
        }
        setState(opened.state);
        if (opened.refreshAfter !== null) {
          const shown = opened.refreshAfter;
          const network = await refreshSaved(deps, shown);
          if (isCurrent && network === "offline") {
            setState({ kind: "ready", bundle: shown, offline: "current" });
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
    };
  }, [attempt, dependencies]);

  // "It will come through as soon as you're back online": while today's paper has not arrived, look again
  // when the app comes back to the foreground and every so often, without flashing the loading state.
  const isWaiting = state.kind === "notArrived";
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

  return {
    state,
    retry: () => {
      setState({ kind: "loading" });
      setAttempt((previous) => previous + 1);
    },
  };
}
