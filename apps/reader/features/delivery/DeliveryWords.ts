import { type DeliveryClock, deliveryAfter, editionDate } from "@slowpaper/core";

/** The quiet link under "Next edition" (docs/specs/010-your-morning.md, decision 5). */
export const changeTheTime = "Change the time";

export const deliveryTimeTitle = "Delivery time";

export const deliveryTimeNote = "Your paper arrives at this time every day, wherever your device is.";

/** What VoiceOver calls the adjustable control (decision 6). */
export const deliveryTimeLabel = "Delivery time";

/** The common times, in a fixed order: shortcuts, not a recommendation (decision 7). */
export const deliveryTimeShortcuts = ["05:30", "06:30", "07:30", "08:30", "18:00"] as const;

export function shortcutLabel(time: string): string {
  return `Set ${time}`;
}

/**
 * When the time takes effect (decision 8), from the date of the Edition on screen: the next one comes at
 * the new time the day after it. That is tomorrow once today's paper is on screen, so today's stays; and
 * today while the reader still has yesterday's.
 */
export function footLine(clock: DeliveryClock, shownDate: string | null, now: number): string {
  const time = clock.deliveryTime;
  if (shownDate === null) {
    return `Your paper arrives at ${time} every day.`;
  }
  const next = deliveryAfter(clock, shownDate);
  if (editionDate(next, clock.timezone) > editionDate(now, clock.timezone)) {
    return `From tomorrow, your paper arrives at ${time}. Today’s stays as it is.`;
  }
  return `From today, your paper arrives at ${time}.`;
}
