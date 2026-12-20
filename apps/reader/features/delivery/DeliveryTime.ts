import { type DeliveryClock, firstDeliveryTime, isQuarterHour, stepDeliveryTime } from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import { deliveryTimeFile, type DeliveryTimeFile } from "./DeliveryTimeFile";

/** The reader's one delivery time, "HH:MM" on the quarter hour (docs/specs/010-your-morning.md, item 6). */
export type DeliveryTime = {
  current: () => string;
  /** Sets the time at once for this run, then on the phone. */
  choose: (time: string) => void;
  /** A quarter hour later (1) or earlier (-1), wrapping past midnight. */
  step: (direction: 1 | -1) => void;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

function storedTime(text: string, log: Log): string | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    log("The delivery time is not JSON", cause);
    return null;
  }
  const time = typeof json === "object" && json !== null && "time" in json ? json.time : null;
  if (typeof time !== "string" || !isQuarterHour(time)) {
    log(`The delivery time ${JSON.stringify(time)} is not a quarter hour`);
    return null;
  }
  return time;
}

export function deliveryTimeFrom(file: DeliveryTimeFile, log: Log): DeliveryTime {
  let time: string | undefined;
  const listeners = new Set<() => void>();

  function read(): string {
    let text: string | null;
    try {
      text = file.readSync();
    } catch (cause) {
      log("The delivery time could not be read", cause);
      return firstDeliveryTime;
    }
    return (text === null ? null : storedTime(text, log)) ?? firstDeliveryTime;
  }

  function current(): string {
    if (time === undefined) {
      time = read();
    }
    return time;
  }

  function choose(chosen: string): void {
    if (!isQuarterHour(chosen)) {
      throw new Error(`${chosen} is not a quarter hour`);
    }
    if (chosen === current()) {
      return;
    }
    time = chosen;
    listeners.forEach((listener) => listener());
    file.write(JSON.stringify({ time: chosen })).catch((cause: unknown) => {
      log("The delivery time could not be remembered on the phone", cause);
    });
  }

  return {
    current,
    choose,
    step: (direction) => choose(stepDeliveryTime(current(), direction)),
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

/** The phone's timezone, read each time it is needed, so a trip is followed (spec 010, item 7). */
export function phoneTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The reader's delivery time where the phone is now. */
export function readerClock(time: string = deliveryTime.current(), timezone: string = phoneTimezone()): DeliveryClock {
  return { deliveryTime: time, timezone };
}
