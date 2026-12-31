import {
  type Appointment,
  type DayShown,
  dayShown,
  type EditionBundle,
  inOrder,
  leftOutNow,
  type YourDay,
} from "@slowpaper/core";
import { DayAhead } from "@slowpaper/ui";
import { useRef, useState } from "react";
import { AppState, useWindowDimensions } from "react-native";

import { useKept } from "../app-shell/KeptStore";
import { useWhenActive } from "../app-shell/useWhenActive";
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

type Read = { day: DayShown; appointments: Appointment[] } | "refused" | "failed";

function readDay(calendar: PhoneCalendar, bundle: EditionBundle, { leftOut }: YourDay, now: number): Read {
  try {
    if (calendar.permission() !== "allowed") {
      return "refused";
    }
    const { date, edition, paper } = bundle;
    const day = dayShown({ date, cutoff: edition.cutoff, timezone: paper.timezone }, now);
    return { day, appointments: inOrder(calendar.appointments(day.date, leftOutNow(leftOut, calendar.calendars()))) };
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
  now = Date.now,
}: {
  bundle: EditionBundle;
  store: YourDayStore;
  calendar: PhoneCalendar;
  /** Tests pass their own. */
  now?: () => number;
}): React.JSX.Element | null {
  const yourDay = useKept(store);
  const { height, fontScale } = useWindowDimensions();
  const [read, setRead] = useState(() => readDay(calendar, bundle, yourDay, now()));
  const [showsAll, setShowsAll] = useState(false);
  const isJustRead = useRef(AppState.currentState === "active");
  useWhenActive(
    () => {
      if (!isJustRead.current) {
        setRead(readDay(calendar, bundle, yourDay, now()));
      }
      isJustRead.current = false;
    },
    yourDay.leftOut.map(({ id }) => id).join(),
  );
  if (read === "refused") {
    return null;
  }
  if (read === "failed") {
    return <DayAhead heading={yourDayTitle} entries={[]} empty={calendarFailed} />;
  }
  const { day, appointments } = read;
  const most = height >= roomyFrom * fontScale ? mostShown.usual : mostShown.low;
  const shown = showsAll ? appointments : appointments.slice(0, most);
  const left = appointments.length - shown.length;
  return (
    <DayAhead
      heading={dayHeading(day, bundle.date)}
      entries={shown.map((appointment) => ({
        time: appointmentTime(appointment),
        title: appointment.title.trim() || untitled,
      }))}
      empty={nothingPlanned(day)}
      more={left === 0 ? undefined : { label: andMore(left), onPress: () => setShowsAll(true) }}
    />
  );
}
