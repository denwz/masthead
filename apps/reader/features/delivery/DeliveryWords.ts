import { type DeliveryClock, deliveryAfter, editionDate, type Weekday } from "@slowpaper/core";

import { weekdays } from "./DeliveryTime";

/** The quiet link under "Next edition" (docs/specs/010-your-morning.md, decision 5). */
export const changeTheTime = "Change the time";

export const deliveryTimeTitle = "Delivery time";

export const deliveryTimeNote = "Your paper arrives at this time, wherever your device is.";

/** Above the days of the week, those with a paper ticked (docs/specs/021-your-whole-morning.md, step 3). */
export const deliveryDaysTitle = "On these days";

const weekdayNames: Record<Weekday, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

/** "Mon" to the eye and "Monday" to VoiceOver. */
export const deliveryDayOptions = weekdays.map((day) => ({
  id: String(day),
  label: weekdayNames[day].slice(0, 3),
  spoken: weekdayNames[day],
}));

/** What VoiceOver calls the adjustable control (decision 6). */
export const deliveryTimeLabel = "Delivery time";

/** The common times, in a fixed order: shortcuts, not a recommendation (decision 7). */
export const deliveryTimeShortcuts = ["05:30", "06:30", "07:30", "08:30", "18:00"] as const;

export function shortcutLabel(time: string): string {
  return `Set ${time}`;
}

/** "today", "tomorrow" or "on Friday". */
function dayFrom(today: string, date: string): string {
  const daysAhead = (Date.parse(date) - Date.parse(today)) / (24 * 60 * 60 * 1000);
  if (daysAhead === 0) {
    return "today";
  }
  return daysAhead === 1 ? "tomorrow" : `on ${weekdayNames[new Date(date).getUTCDay() as Weekday]}`;
}

/**
 * When the time takes effect (decision 8), from the date of the Edition on screen: the next one comes at
 * the new time the day after it. That is tomorrow once today's paper is on screen, so today's stays; and
 * today while the reader still has yesterday's. With papers on some days only, it names the day of the next one,
 * which is due already when the reader ticks a day whose time has passed.
 */
export function footLine(clock: DeliveryClock, shownDate: string | null, now: number): string {
  const { deliveryTime: time, days = weekdays } = clock;
  const isEveryDay = days.length === weekdays.length;
  if (shownDate === null) {
    return `Your paper arrives at ${time} ${isEveryDay ? "every day" : "on the days you chose"}.`;
  }
  const today = editionDate(now, clock.timezone);
  const delivery = deliveryAfter(clock, shownDate);
  const next = editionDate(delivery, clock.timezone);
  if (!isEveryDay && delivery <= now) {
    return "Your next paper is due now.";
  }
  if (!isEveryDay) {
    return `Your next paper arrives ${dayFrom(today, next)} at ${time}.`;
  }
  if (next > today) {
    return `From tomorrow, your paper arrives at ${time}. Today’s stays as it is.`;
  }
  return `From today, your paper arrives at ${time}.`;
}
