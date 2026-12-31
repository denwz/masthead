import type { CalendarName } from "@slowpaper/core";
import { requireOptionalNativeModule } from "expo";

export type CalendarPermission = "allowed" | "refused" | "notAsked";

type SlowpaperCalendarModule = {
  permission: () => CalendarPermission;
  askPermission: () => Promise<CalendarPermission>;
  calendars: () => CalendarName[];
  /** The times are "HH:MM" on the phone's clock, and missing outside the asked day. */
  appointments: (
    date: string,
    leftOut: string[],
  ) => { title: string; isAllDay: boolean; starts?: string | null; ends?: string | null }[];
};

export const slowpaperCalendar = requireOptionalNativeModule<SlowpaperCalendarModule>("SlowpaperCalendar");
