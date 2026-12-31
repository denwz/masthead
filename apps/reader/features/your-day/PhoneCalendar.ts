import type { Appointment, CalendarName } from "@slowpaper/core";

import type { CalendarPermission } from "../../modules/slowpaper-calendar";

/** The phone's calendars, to read only, so a test can stand in for them. */
export type PhoneCalendar = {
  permission: () => CalendarPermission;
  /** Brings up iOS's question the first time; afterwards it answers without asking. */
  askPermission: () => Promise<CalendarPermission>;
  calendars: () => CalendarName[];
  /** What is on this date, "YYYY-MM-DD", in every calendar but those with these identifiers. */
  appointments: (date: string, leftOut: string[]) => Appointment[];
};

/** Only iOS has Your day: not the web, and Android comes later (docs/specs/021-your-whole-morning.md, step 2). */
export const phoneCalendar: PhoneCalendar | null = null;
