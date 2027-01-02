import type { Appointment, CalendarName, DayShown } from "@slowpaper/core";

import { shortDate } from "../edition/Words";

export const yourDayTitle = "Your day";

/** Above the appointments. Yesterday's paper carries another date, so there the day is named. */
export function dayHeading({ date, is }: DayShown, paperDate: string): string {
  if (is === "tomorrow") {
    return "Tomorrow";
  }
  return date === paperDate ? yourDayTitle : `Today, ${shortDate(date)}`;
}

export function appointmentTime({ isAllDay, starts, ends }: Appointment): string {
  if (isAllDay || (starts === null && ends === null)) {
    return "All day";
  }
  return starts ?? `Until ${ends}`;
}

export const untitled = "No title";

export function nothingPlanned({ is }: DayShown): string {
  return `Nothing in your calendar ${is}.`;
}

export const calendarFailed = "Your calendar couldn’t be read.";

export function andMore(count: number): string {
  return `and ${count} more`;
}

export const yourDayLine =
  "The weather and the day’s appointments at the top of your paper. Your appointments stay on this device.";

/** Before iOS asks: its question speaks of full access, because it has none for reading alone. */
export const beforeAsking =
  "iOS will ask for full access to your calendars, because it has no smaller choice. Slowpaper only reads, and never changes anything.";

export const showSwitch = { label: "Show my appointments", on: "On", off: "Off" };
export const calendarsHeading = "From these calendars";
export const calendarSwitch = { on: "Shown", off: "Left out" };
export const noCalendars = "This device has no calendars.";
export const calendarRefused =
  "Slowpaper may not read your calendar, so your paper is printed without it. You can change that in Settings.";
export const askingFailed = "iOS could not ask for your calendar. Try again in a moment.";
export const yourDayNotSaved = "That couldn’t be saved on this device, so it was undone. Try again.";

/** The calendar's name, with its account where another one has the same name. */
export function calendarLabel({ title, account }: CalendarName, all: readonly CalendarName[]): string {
  return all.filter((other) => other.title === title).length > 1 ? `${title}, ${account}` : title;
}
