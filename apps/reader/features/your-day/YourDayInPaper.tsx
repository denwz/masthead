import {
  type Appointment,
  type DayShown,
  dayShown,
  firstLines,
  type EditionBundle,
  inOrder,
  leftOutNow,
  paperDay,
  wallClock,
  type YourDay,
} from "@slowpaper/core";
import { DayAhead } from "@slowpaper/ui";
import { useRef, useState } from "react";
import { AppState, useWindowDimensions } from "react-native";

import { useKept } from "../app-shell/KeptStore";
import { useWhenActive } from "../app-shell/useWhenActive";
import { phoneTimezone } from "../delivery/DeliveryTime";
import type { PhoneCalendar } from "./PhoneCalendar";
import type { YourDayStore } from "./YourDayStore";
import {
  andMore,
  appointmentTime,
  dayHeading,
  calendarFailed,
  nothingPlanned,
  untitled,
  yourDayTitle,
} from "./YourDayWords";

/** How many appointments stand above the news, on a phone and on one too low for that and the first headline. */
const mostShown = { usual: 5, low: 2 };
/** The height of a window that has room for five and the first headline under a picture, at the usual text size. */
const roomyFrom = 750;

/** The clock, "HH:MM", as they were read; null for another day than today. */
type Read = { day: DayShown; appointments: Appointment[]; clock: string | null } | "refused" | "failed";

function readDay(
  calendar: PhoneCalendar,
  bundle: EditionBundle,
  { leftOut }: YourDay,
  now: number,
  timezone: string,
): Read {
  try {
    if (calendar.permission() !== "allowed") {
      return "refused";
    }
    const { edition, paper, printedAt } = bundle;
    const { cutoff } = edition;
    const day = dayShown({ date: paperDay(bundle), cutoff, timezone: paper.timezone, printedAt }, now, timezone);
    const clock = day.is === "today" ? wallClock(now, timezone).slice(-"HH:MM".length) : null;
    return {
      day,
      appointments: inOrder(calendar.appointments(day.date, leftOutNow(leftOut, calendar.calendars()))),
      clock,
    };
  } catch (cause) {
    console.error("The calendar could not be read", cause);
    return "failed";
  }
}

/**
 * The reader's appointments under the date. They are read as the paper is printed, so that nothing under them moves
 * later, and again when the reader comes back. Without permission the paper is as it was before.
 */
export function YourDayInPaper({
  bundle,
  store,
  calendar,
  isBesideNews = false,
  now = Date.now,
  timezone = phoneTimezone,
}: {
  bundle: EditionBundle;
  store: YourDayStore;
  calendar: PhoneCalendar;
  /** In the reader's own column of a wide page. */
  isBesideNews?: boolean;
  /** Tests pass their own. */
  now?: () => number;
  /** The phone's timezone now, which a trip changes while the paper stays; tests pass their own. */
  timezone?: () => string;
}): React.JSX.Element | null {
  const yourDay = useKept(store);
  const { height, fontScale } = useWindowDimensions();
  const [read, setRead] = useState(() => readDay(calendar, bundle, yourDay, now(), timezone()));
  const [showsAll, setShowsAll] = useState(false);
  const isJustRead = useRef(AppState.currentState === "active");
  useWhenActive(
    () => {
      if (!isJustRead.current) {
        setRead(readDay(calendar, bundle, yourDay, now(), timezone()));
      }
      isJustRead.current = false;
    },
    yourDay.leftOut.map(({ id }) => id).join(),
  );
  if (read === "refused") {
    return null;
  }
  if (read === "failed") {
    return <DayAhead heading={yourDayTitle} entries={[]} empty={calendarFailed} isBesideNews={isBesideNews} />;
  }
  const { day, appointments, clock } = read;
  const most = height >= roomyFrom * fontScale ? mostShown.usual : mostShown.low;
  const shown = showsAll ? appointments : firstLines(appointments, most, clock);
  const left = appointments.length - shown.length;
  return (
    <DayAhead
      isBesideNews={isBesideNews}
      heading={dayHeading(day, paperDay(bundle))}
      entries={shown.map((appointment) => ({
        time: appointmentTime(appointment),
        title: appointment.title.trim() || untitled,
      }))}
      empty={nothingPlanned(day)}
      more={left === 0 ? undefined : { label: andMore(left), onPress: () => setShowsAll(true) }}
    />
  );
}
