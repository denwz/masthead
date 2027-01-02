import {
  type Appointment,
  type DayShown,
  dayShown,
  firstLines,
  type EditionBundle,
  type Forecast,
  inOrder,
  leftOutNow,
  paperDay,
  wallClock,
  type YourDay,
  type YourDayHolds,
} from "@slowpaper/core";
import { DayAhead, usePalette } from "@slowpaper/ui";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, AppState, useWindowDimensions } from "react-native";

import { useKept } from "../app-shell/KeptStore";
import { useWhenActive } from "../app-shell/useWhenActive";
import { visitPage } from "../article/PublisherPage";
import { phoneTimezone } from "../delivery/DeliveryTime";
import type { PhoneCalendar } from "./PhoneCalendar";
import type { WeatherDesk } from "./WeatherDesk";
import { sourcesFailed, sourcesOffline, usualLine, weatherLine, weatherMark, weatherMarkLabel } from "./WeatherWords";
import type { YourDayStore } from "./YourDayStore";
import { andMore, appointmentTime, dayHeading, calendarFailed, nothingPlanned, untitled } from "./YourDayWords";

/** How many lines stand above the news, on a phone and on one too low for that and the first headline. */
const mostShown = { usual: 5, low: 2 };
/** The height of a window that has room for five and the first headline under a picture, at the usual text size. */
const roomyFrom = 750;

/** How long a paper that was just printed keeps the line of the weather free. */
const forecastWithinMs = 1000;

/** The clock, "HH:MM", as they were read; null for another day than today. */
type Read = { day: DayShown; clock: string | null; appointments: Appointment[] | "none" | "failed" };

function readDay(
  calendar: PhoneCalendar | null,
  bundle: EditionBundle,
  { isOn, leftOut }: YourDay,
  now: number,
  timezone: string,
): Read {
  const { edition, paper, printedAt } = bundle;
  const { cutoff } = edition;
  const day = dayShown({ date: paperDay(bundle), cutoff, timezone: paper.timezone, printedAt }, now, timezone);
  const clock = day.is === "today" ? wallClock(now, timezone).slice(-"HH:MM".length) : null;
  try {
    const appointments =
      isOn && calendar?.permission() === "allowed"
        ? inOrder(calendar.appointments(day.date, leftOutNow(leftOut, calendar.calendars())))
        : "none";
    return { day, clock, appointments };
  } catch (cause) {
    console.error("The calendar could not be read", cause);
    return { day, clock, appointments: "failed" };
  }
}

/** Where the reader's day comes from: what they chose, the phone's calendar if it has one for us, and the weather. */
export type YourDaySources = { store: YourDayStore; calendar: PhoneCalendar | null; weather: WeatherDesk };

/** Asked at every render: React Compiler would keep the first answer of a plain call, as the desk stays the same. */
function useWantedFor(desk: WeatherDesk): string | null {
  return useSyncExternalStore(desk.store.subscribe, desk.wantedFor);
}

/** What the reader's day holds, or null when there is nothing to print: not turned on, or without iOS's permission. */
export function useYourDayHolds({ store, calendar, weather }: YourDaySources): YourDayHolds | null {
  const { isOn } = useKept(store);
  const wantedFor = useWantedFor(weather);
  if (isOn && calendar?.permission() === "allowed") {
    return "appointments";
  }
  return wantedFor === null ? null : "weather";
}

/**
 * The place the weather was wanted for as the paper was printed, or as the reader last left the app. Until they leave it,
 * another place than this one is what they chose with the paper open.
 */
export function useSettledFor(desk: WeatherDesk): string | null {
  const [settledFor, setSettledFor] = useState(desk.wantedFor);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        setSettledFor(desk.wantedFor());
      }
    });
    return () => subscription.remove();
  }, [desk]);
  return settledFor;
}

/**
 * The forecast of a day for the paper, null when there is none, or "onItsWay" while its line is kept free: for a second
 * after the paper is printed or the reader comes back. One that comes later waits until they come back again, so that
 * nothing moves while they read. What they turn on or change in an open paper stands as soon as it is there, until they
 * leave the app.
 */
function useForecast(
  desk: WeatherDesk,
  date: string,
  settledFor: string | null,
): { forecast: Forecast; sources: string } | "onItsWay" | null {
  const wantedFor = useWantedFor(desk);
  const [shown, setShown] = useState(() => ({ place: wantedFor, answer: desk.current() }));
  /** A new one each time the line is kept free anew. */
  const [room, setRoom] = useState<object | null>({});
  const show = (): void => setShown({ place: desk.wantedFor(), answer: desk.current() });
  useWhenActive(() => {
    show();
    setRoom({});
  });
  const onAnswer = useEffectEvent(() => {
    if (room !== null || desk.wantedFor() !== settledFor) {
      show();
    }
  });
  useEffect(() => desk.subscribe(onAnswer), [desk]);
  useEffect(() => {
    if (room === null) {
      return undefined;
    }
    const second = setTimeout(() => setRoom(null), forecastWithinMs);
    return () => clearTimeout(second);
  }, [room]);

  const answer = shown.place === wantedFor ? shown.answer : null;
  if (wantedFor === null || answer === null) {
    return wantedFor !== null && wantedFor === settledFor && room !== null ? "onItsWay" : null;
  }
  const forecast = answer.days.find((day) => day.date === date);
  return forecast === undefined ? null : { forecast, sources: answer.sources };
}

/**
 * The weather and the reader's appointments under the date. The appointments are read as the paper is printed, so that
 * nothing under them moves later, and again when the reader comes back. Without permission the paper is as it was before.
 */
export function YourDayInPaper({
  bundle,
  sources: { store, calendar, weather },
  settledFor,
  isBesideNews = false,
  now = Date.now,
  timezone = phoneTimezone,
}: {
  bundle: EditionBundle;
  sources: YourDaySources;
  /** From `useSettledFor`, which lives as long as the paper. */
  settledFor: string | null;
  /** In the reader's own column of a wide page. */
  isBesideNews?: boolean;
  /** Tests pass their own. */
  now?: () => number;
  /** The phone's timezone now, which a trip changes while the paper stays; tests pass their own. */
  timezone?: () => string;
}): React.JSX.Element | null {
  const yourDay = useKept(store);
  const palette = usePalette();
  const { height, fontScale } = useWindowDimensions();
  const [read, setRead] = useState(() => readDay(calendar, bundle, yourDay, now(), timezone()));
  const [showsAll, setShowsAll] = useState(false);
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const isJustRead = useRef(AppState.currentState === "active");
  useWhenActive(
    () => {
      if (!isJustRead.current) {
        setRead(readDay(calendar, bundle, yourDay, now(), timezone()));
      }
      isJustRead.current = false;
    },
    `${yourDay.isOn} ${yourDay.leftOut.map(({ id }) => id).join()}`,
  );
  const { day, appointments, clock } = read;
  const answer = useForecast(weather, day.date, settledFor);
  if (appointments === "none" && answer === null) {
    return null;
  }

  const openSources = async (url: string): Promise<void> => {
    setNotice(undefined);
    const visit = await visitPage(url, { readerMode: false, palette });
    if (visit !== "opened") {
      const line = visit === "offline" ? sourcesOffline : sourcesFailed;
      setNotice(line);
      AccessibilityInfo.announceForAccessibility(line);
    }
  };
  const planned = typeof appointments === "string" ? [] : appointments;
  const most = height >= roomyFrom * fontScale ? mostShown.usual : mostShown.low;
  // The weather takes the place of one, so the news begins where it did, and stays there when no forecast comes.
  const shown = showsAll ? planned : firstLines(planned, answer === null ? most : most - 1, clock);
  const left = planned.length - shown.length;
  return (
    <DayAhead
      isBesideNews={isBesideNews}
      heading={dayHeading(day, paperDay(bundle))}
      weather={
        answer === null
          ? undefined
          : {
              line: answer === "onItsWay" ? usualLine : weatherLine(answer.forecast),
              isOnItsWay: answer === "onItsWay",
              mark: weatherMark,
              markLabel: weatherMarkLabel,
              onOpenSources: () => answer !== "onItsWay" && void openSources(answer.sources),
              notice,
            }
      }
      entries={shown.map((appointment) => ({
        time: appointmentTime(appointment),
        title: appointment.title.trim() || untitled,
      }))}
      empty={appointments === "none" ? undefined : appointments === "failed" ? calendarFailed : nothingPlanned(day)}
      more={left === 0 ? undefined : { label: andMore(left), onPress: () => setShowsAll(true) }}
    />
  );
}
