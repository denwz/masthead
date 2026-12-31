import { slowpaperCalendar } from "../../modules/slowpaper-calendar";
import type { PhoneCalendar } from "./PhoneCalendar";

export type { PhoneCalendar } from "./PhoneCalendar";

function calendarFrom(native: NonNullable<typeof slowpaperCalendar>): PhoneCalendar {
  return {
    permission: () => native.permission(),
    askPermission: () => native.askPermission(),
    calendars: () => native.calendars(),
    appointments: (date, leftOut) =>
      native
        .appointments(date, leftOut)
        .map(({ title, isAllDay, starts, ends }) => ({ title, isAllDay, starts: starts ?? null, ends: ends ?? null })),
  };
}

/** Null in a build that was made before the module was added. */
export const phoneCalendar: PhoneCalendar | null = slowpaperCalendar === null ? null : calendarFrom(slowpaperCalendar);
