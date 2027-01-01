import { arrivals, type DeliveryClock, wallClock } from "@slowpaper/core";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { readerClock } from "../delivery/DeliveryTime";
import { shownDeliveredDate } from "../edition/CurrentEdition";
import { morningNotificationFile, type MorningNotificationFile } from "./MorningNotificationFile";
import { type NotificationPermission, phoneNotifications, type PhoneNotifications } from "./PhoneNotifications";

/**
 * What the switch shows: "refused" is off because notifications are off in Settings, and "failed" is off
 * because the phone could not set them.
 */
export type SwitchState = "off" | "on" | "refused" | "failed";

/** The one notification Slowpaper sends (docs/specs/011-morning-notification.md). */
export type MorningNotification = {
  current: () => SwitchState;
  subscribe: (listener: () => void) => () => void;
  /** Turning it on is the only thing that brings up the phone's permission question (item 2). */
  turn: (on: boolean) => Promise<void>;
  /** The Edition, or the message in its place, is on screen: from now on the week may be set. */
  editionSettled: () => Promise<void>;
  /** Sets the next seven again, while the reader is in the app (item 6). */
  refresh: () => Promise<void>;
  /**
   * A background download brought the Edition of this date: sets what is left of the week again, never more,
   * and leaves only the newest of the notifications that have come (decision 14).
   */
  downloaded: (date: string) => Promise<void>;
  clearDelivered: () => Promise<void>;
};

type Stored = {
  /** The reader asked for it, even if Settings now refuses. */
  on: boolean;
  /** The last date whose notification has come, so no day gets a second one. */
  told: string | null;
  /** The arrivals last set, on the phone's own clock. */
  week: string[];
};

type Log = (message: string, cause?: unknown) => void;

type Dependencies = {
  phone: PhoneNotifications;
  file: MorningNotificationFile;
  now: () => number;
  clock: () => DeliveryClock;
  /** The date of the last delivery the Edition on screen is for. */
  shownDate: () => string | null;
  /** Whether the reader is in the app, rather than iOS running it in the background. */
  isOpen: () => boolean;
  log: Log;
};

const neverAsked: Stored = { on: false, told: null, week: [] };

function isStored(json: unknown): json is Stored {
  if (typeof json !== "object" || json === null || !("on" in json && "told" in json && "week" in json)) {
    return false;
  }
  return (
    typeof json.on === "boolean" &&
    (json.told === null || typeof json.told === "string") &&
    Array.isArray(json.week) &&
    json.week.every((arrival) => typeof arrival === "string")
  );
}

function storedIn(text: string, log: Log): Stored | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    log("The stored notification choice is not JSON", cause);
    return null;
  }
  if (!isStored(json)) {
    log("The stored notification choice is not usable");
    return null;
  }
  return json;
}

function dateOf(arrival: string): string {
  return arrival.slice(0, 10);
}

function later(one: string | null, other: string | null): string | null {
  return one === null || (other !== null && other > one) ? other : one;
}

export function morningNotificationFrom({
  phone,
  file,
  now,
  clock,
  shownDate,
  isOpen,
  log,
}: Dependencies): MorningNotification {
  let stored: Stored | undefined;
  let permission: NotificationPermission | undefined;
  let hasFailed = false;
  let isSettled = false;
  let isRefreshQueued = false;
  /** The stored choice was lost, so what the phone still holds from it has to go. */
  let isChoiceLost = false;
  let lastTurn = 0;
  let work: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();
  const notify = (): void => listeners.forEach((listener) => listener());

  function read(): Stored {
    let text: string | null;
    try {
      text = file.readSync();
    } catch (cause) {
      log("The stored notification choice could not be read", cause);
      isChoiceLost = true;
      return neverAsked;
    }
    const kept = text === null ? neverAsked : storedIn(text, log);
    isChoiceLost = kept === null;
    return kept ?? neverAsked;
  }

  function choice(): Stored {
    stored ??= read();
    return stored;
  }

  async function keep(next: Stored): Promise<void> {
    stored = next;
    notify();
    try {
      await file.write(JSON.stringify(next));
    } catch (cause) {
      log("The notification choice could not be kept on the phone", cause);
    }
  }

  /** One change to the phone's schedule at a time, in order. */
  function queue(change: () => Promise<void>): Promise<void> {
    work = work.then(change);
    return work;
  }

  /**
   * The last date whose notification has come: one set and no longer waiting on the phone, which holds in
   * whatever timezone it came. A date still ahead can only be left from a clock that was wrong.
   */
  async function lastTold(): Promise<string | null> {
    const { told, week } = choice();
    const waiting = new Set(week.length === 0 ? [] : await phone.scheduledDates());
    const today = dateOf(wallClock(now(), clock().timezone));
    const come = week.map(dateOf).filter((date) => !waiting.has(date));
    return [told, ...come].filter((date) => date !== null && date <= today).reduce(later, null);
  }

  async function setWeek(received: string | null, until?: string): Promise<void> {
    const told = await lastTold();
    stored = { ...choice(), told };
    if (choice().on) {
      permission = await phone.permission();
      notify();
    }
    const week =
      choice().on && permission === "allowed"
        ? arrivals(clock(), { received: later(received, told), now: now(), until })
        : [];
    await phone.cancelScheduled();
    for (const arrival of week) {
      await phone.schedule(arrival);
    }
    isChoiceLost = false;
    await keep({ on: choice().on, told, week });
  }

  async function giveUp(cause: unknown): Promise<void> {
    log("The morning notification could not be set", cause);
    hasFailed = true;
    await keep({ on: false, told: choice().told, week: [] });
    try {
      await phone.cancelScheduled();
    } catch (cancelCause) {
      log("The notifications already set could not be cancelled", cancelCause);
    }
  }

  /** Quick changes, such as a held + on the delivery time, share one refresh. */
  async function refresh(): Promise<void> {
    if (isRefreshQueued) {
      return work;
    }
    const { on } = choice();
    if (!isSettled || !isOpen() || !(on || isChoiceLost)) {
      return undefined;
    }
    isRefreshQueued = true;
    return queue(async () => {
      isRefreshQueued = false;
      try {
        await setWeek(shownDate());
      } catch (cause) {
        await giveUp(cause);
      }
    });
  }

  return {
    current: () => {
      if (!choice().on) {
        return hasFailed ? "failed" : "off";
      }
      if (permission === "refused") {
        return "refused";
      }
      return permission === "notAsked" ? "off" : "on";
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    turn: async (on) => {
      lastTurn += 1;
      const turn = lastTurn;
      hasFailed = false;
      try {
        if (on) {
          // Not in the queue: a question left unanswered must not hold up a background download.
          permission = await phone.askPermission();
        }
      } catch (cause) {
        return queue(() => giveUp(cause));
      }
      return queue(async () => {
        if (turn !== lastTurn) {
          return;
        }
        try {
          await keep({ ...choice(), on });
          await setWeek(shownDate());
        } catch (cause) {
          await giveUp(cause);
        }
      });
    },
    editionSettled: () => {
      isSettled = true;
      return refresh();
    },
    refresh,
    downloaded: (date) =>
      queue(async () => {
        try {
          await phone.clearOlder();
        } catch (cause) {
          log("Older notifications could not be cleared", cause);
        }
        const last = choice().week.at(-1);
        if (last === undefined) {
          return;
        }
        try {
          await setWeek(date, dateOf(last));
        } catch (cause) {
          log("The morning notification could not be set", cause);
        }
      }),
    clearDelivered: async () => {
      try {
        await phone.clearDelivered();
      } catch (cause) {
        log("Delivered notifications could not be cleared", cause);
      }
    },
  };
}

export const morningNotification: MorningNotification | null =
  phoneNotifications === null
    ? null
    : morningNotificationFrom({
        phone: phoneNotifications,
        file: morningNotificationFile,
        now: Date.now,
        clock: readerClock,
        shownDate: () => shownDeliveredDate(readerClock()),
        isOpen: () => AppState.currentState === "active",
        log: (message, cause) => console.error(message, ...(cause === undefined ? [] : [cause])),
      });

/** What the switch shows, kept current. */
export function useSwitchState(notification: MorningNotification): SwitchState {
  return useSyncExternalStore(notification.subscribe, notification.current);
}
