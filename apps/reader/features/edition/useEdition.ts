import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AppState } from "react-native";

import { type EditionBundle, editionDate, lastDelivery } from "@slowpaper/core";

import { useIsFocused } from "../app-shell/Router";
import { keepFullTexts, showFullTexts } from "./FullTexts";
import {
  type EditionDependencies,
  type EditionState,
  isOutOfDate,
  type OpenedEdition,
  openEdition,
  type PrintedNow,
  printPaperNow,
  refreshSaved,
} from "./OpenEdition";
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

/**
 * Keeps what follows an Edition, its full texts and its images, once the screen is idle, so it never competes
 * with the first frame. Neither waits for the other: the texts can take a minute on a slow connection.
 */
function keepWhenIdle(
  bundle: EditionBundle,
  deps: EditionDependencies,
  keepTexts: (bundle: EditionBundle, deps: EditionDependencies) => Promise<unknown>,
): () => void {
  return whenIdle(() => {
    Promise.all([keepTexts(bundle, deps), prefetchImages(bundle, deps.prefetch, deps.note)]).catch((cause: unknown) => {
      deps.log("Keeping the Edition's full texts and images for offline failed", cause);
    });
  });
}

function phoneDate({ now, clock }: EditionDependencies): string {
  return editionDate(now, clock.timezone);
}

/** Today's Edition for the screen, and a way to try again after the presses jam. */
export function useEdition(dependencies: () => EditionDependencies): {
  state: EditionState;
  /** The phone's date "YYYY-MM-DD" when the reader last opened the paper or came back to it. */
  today: string | null;
  retry: () => void;
  /** Prints the reader's own Paper from the newest stories; `show` then puts it on screen. */
  printNow: (shown: EditionBundle, hasParked: boolean) => Promise<PrintedNow>;
  show: (printed: EditionBundle) => void;
} {
  const [today, setToday] = useState<string | null>(null);
  const [latest, setLatest] = useState<EditionState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  /** The cutoff of the paper the reader printed last: nothing older that was on its way takes its place. */
  const printedCutoff = useRef(-Infinity);

  useEffect(() => {
    let isCurrent = true;
    const cancels: (() => void)[] = [];
    /**
     * The reader has left, or printed a newer paper themselves, while this one was on its way. Asked out here, because
     * React Compiler leaves out a hook with such a choice inside a try, and every story would be handed new functions.
     */
    const isOvertaken = ({ state: opened }: OpenedEdition): boolean =>
      !isCurrent || (opened.kind === "ready" && opened.bundle.edition.cutoff < printedCutoff.current);
    async function load(): Promise<void> {
      const deps = dependencies();
      try {
        const opened = await openEdition(deps);
        if (isOvertaken(opened)) {
          return;
        }
        setLatest(opened.state);
        setToday(phoneDate(deps));
        if (opened.state.kind === "ready") {
          cancels.push(keepWhenIdle(opened.state.bundle, deps, showFullTexts));
        }
        if (opened.refreshAfter !== null) {
          const shown = opened.refreshAfter;
          const refreshed = await refreshSaved(deps, shown);
          if (isOvertaken(opened)) {
            return;
          }
          if (refreshed.network === "offline") {
            setLatest({ kind: "ready", bundle: shown, notice: "offline" });
          }
          if (refreshed.saved !== null) {
            cancels.push(keepWhenIdle(refreshed.saved, deps, keepFullTexts));
          }
        }
      } catch (cause) {
        deps.log("Opening the Edition failed", cause);
        if (isCurrent) {
          setLatest({ kind: "error", delivery: lastDelivery(deps.clock, deps.now) });
        }
      }
    }
    load();
    return () => {
      isCurrent = false;
      cancels.forEach((cancel) => cancel());
    };
  }, [attempt, dependencies]);

  // While today's paper has not arrived, offline or because it is late, look again every so often, without
  // flashing the loading state.
  const isWaiting =
    latest.kind === "notArrived" ||
    (latest.kind === "ready" && (latest.notice === "late" || latest.notice === "offlineOlder"));
  useEffect(() => {
    if (!isWaiting) {
      return undefined;
    }
    const timer = setInterval(() => setAttempt((previous) => previous + 1), notArrivedRetryMs);
    return () => clearInterval(timer);
  }, [isWaiting]);

  // iOS keeps the app in memory overnight, so look again when the reader comes back to it and the paper is no
  // longer today's, or was still loading when they left. Full texts that could not be fetched get another try.
  const onReturn = useEffectEvent(() => {
    setToday(phoneDate(dependencies()));
    if (latest.kind === "ready" ? isOutOfDate(latest.bundle, dependencies()) : latest.kind !== "error") {
      setAttempt((previous) => previous + 1);
    } else if (latest.kind === "ready") {
      const deps = dependencies();
      showFullTexts(latest.bundle, deps).catch((cause: unknown) => {
        deps.log("Fetching the full texts again failed", cause);
      });
    }
  });
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState === "active") {
        onReturn();
      }
    });
    return () => subscription.remove();
  }, []);

  // While the first Edition is still loading, it is today's already.
  const isLoading = latest.kind === "loading";
  useEffect(
    () => (isLoading ? undefined : onOpenTodaysEdition(() => setAttempt((previous) => previous + 1))),
    [isLoading],
  );

  // A story open over the paper belongs to it, and so does its "Why is this here?". Whatever arrives meanwhile
  // waits until the reader is back at the paper.
  const isInFront = useIsFocused();
  const [state, setState] = useState(latest);
  if (state !== latest && (isInFront || state.kind !== "ready")) {
    setState(latest);
  }

  return {
    state,
    today,
    printNow: async (shown, hasParked) => {
      const deps = dependencies();
      try {
        return await printPaperNow(deps, shown, hasParked);
      } catch (cause) {
        deps.log("Printing a paper now failed", cause);
        return { outcome: "failed" };
      }
    },
    show: (printed) => {
      const deps = dependencies();
      printedCutoff.current = printed.edition.cutoff;
      setLatest({ kind: "ready", bundle: printed, notice: null });
      setToday(phoneDate(deps));
      keepWhenIdle(printed, deps, showFullTexts);
    },
    retry: () => {
      setLatest({ kind: "loading" });
      setAttempt((previous) => previous + 1);
    },
  };
}
