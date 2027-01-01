import { type DeliveryClock, firstDeliveryTime, isQuarterHour, stepDeliveryTime, type Weekday } from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import { deliveryTimeFile, type DeliveryTimeFile } from "./DeliveryTimeFile";

/** The days of the week in the order of the page. */
export const weekdays: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/**
 * The reader's one delivery time, "HH:MM" on the quarter hour (docs/specs/010-your-morning.md, item 6), and the days
 * their paper comes on (docs/specs/021-your-whole-morning.md, step 3).
 */
export type DeliveryTime = {
  current: () => string;
  days: () => readonly Weekday[];
  /** Sets the days at once for this run, then on the phone. There is always one left. */
  chooseDays: (days: readonly Weekday[]) => void;
  /** Sets the time at once for this run, then on the phone. */
  choose: (time: string) => void;
  /** A quarter hour later (1) or earlier (-1), wrapping past midnight. */
  step: (direction: 1 | -1) => void;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

type Chosen = { time: string; days: readonly Weekday[] };

const atFirst: Chosen = { time: firstDeliveryTime, days: weekdays };

/** The days a file names, or every day: a file from before they could be chosen names none. */
function storedDays(json: object, log: Log): readonly Weekday[] {
  if (!("days" in json)) {
    return weekdays;
  }
  const stored = json.days;
  const days = weekdays.filter((day) => Array.isArray(stored) && stored.includes(day));
  if (days.length === 0) {
    log(`The delivery days ${JSON.stringify(stored)} are not days of the week`);
    return weekdays;
  }
  return days;
}

function storedChoice(text: string, log: Log): Chosen {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    log("The delivery time is not JSON", cause);
    return atFirst;
  }
  const time = typeof json === "object" && json !== null && "time" in json ? json.time : null;
  if (typeof time !== "string" || !isQuarterHour(time)) {
    log(`The delivery time ${JSON.stringify(time)} is not a quarter hour`);
    return atFirst;
  }
  return { time, days: storedDays(json as object, log) };
}

export function deliveryTimeFrom(file: DeliveryTimeFile, log: Log): DeliveryTime {
  let chosen: Chosen | undefined;
  const listeners = new Set<() => void>();

  function read(): Chosen {
    let text: string | null;
    try {
      text = file.readSync();
    } catch (cause) {
      log("The delivery time could not be read", cause);
      return atFirst;
    }
    return text === null ? atFirst : storedChoice(text, log);
  }

  function choice(): Chosen {
    chosen ??= read();
    return chosen;
  }

  function keep(next: Chosen): void {
    chosen = next;
    listeners.forEach((listener) => listener());
    file.write(JSON.stringify(next)).catch((cause: unknown) => {
      log("The delivery time could not be remembered on the phone", cause);
    });
  }

  function choose(time: string): void {
    if (!isQuarterHour(time)) {
      throw new Error(`${time} is not a quarter hour`);
    }
    if (time !== choice().time) {
      keep({ ...choice(), time });
    }
  }

  return {
    current: () => choice().time,
    days: () => choice().days,
    chooseDays: (picked) => {
      const days = weekdays.filter((day) => picked.includes(day));
      if (days.length > 0) {
        keep({ ...choice(), days });
      }
    },
    choose,
    step: (direction) => choose(stepDeliveryTime(choice().time, direction)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const deliveryTime: DeliveryTime = deliveryTimeFrom(deliveryTimeFile, (message, cause) =>
  console.error(message, ...(cause === undefined ? [] : [cause])),
);

/** The reader's delivery time, kept current when they change it. */
export function useDeliveryTime(store: DeliveryTime = deliveryTime): string {
  return useSyncExternalStore(store.subscribe, store.current);
}

/** The days the reader's paper comes on, kept current when they change them. */
export function useDeliveryDays(store: DeliveryTime = deliveryTime): readonly Weekday[] {
  return useSyncExternalStore(store.subscribe, store.days);
}

/** The phone's timezone, read each time it is needed, so a trip is followed (spec 010, item 7). */
export function phoneTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The reader's delivery time and days where the phone is now. */
export function readerClock(
  time: string = deliveryTime.current(),
  days: readonly Weekday[] = deliveryTime.days(),
  timezone: string = phoneTimezone(),
): DeliveryClock {
  return { deliveryTime: time, timezone, days };
}
