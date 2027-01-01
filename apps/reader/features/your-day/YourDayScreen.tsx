import { type CalendarName, leftOutNow, type YourDay } from "@slowpaper/core";
import { EditorHeading, space, TextLink, Type, WordSwitch } from "@slowpaper/ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import type { CalendarPermission } from "../../modules/slowpaper-calendar";
import { useKept } from "../app-shell/KeptStore";
import { openSettings } from "../app-shell/Settings";
import { router } from "../app-shell/Router";
import { useWhenActive } from "../app-shell/useWhenActive";
import { EditorPage } from "../edit/EditorPage";
import { doneLabel } from "../edit/EditWords";
import { openSettingsLabel } from "../notification/NotificationWords";
import { type PhoneCalendar, phoneCalendar } from "./PhoneCalendar";
import { WeatherChoice } from "./WeatherChoice";
import { type WeatherDesk, weatherDesk } from "./WeatherDesk";
import { type YourDayStore, yourDayStore } from "./YourDayStore";
import {
  askingFailed,
  beforeAsking,
  calendarLabel,
  calendarRefused,
  calendarsHeading,
  calendarSwitch,
  noCalendars,
  showSwitch,
  yourDayLine,
  yourDayNotSaved,
  yourDayTitle,
} from "./YourDayWords";

function Calendars({
  calendar,
  leftOut,
  onChange,
}: {
  calendar: PhoneCalendar;
  leftOut: CalendarName[];
  onChange: (leftOut: CalendarName[]) => void;
}): React.JSX.Element {
  const calendars = calendar.calendars();
  return (
    <>
      <EditorHeading title={calendarsHeading} />
      {calendars.length === 0 ? <Type role="summary">{noCalendars}</Type> : null}
      {calendars.map((one) => (
        <WordSwitch
          key={one.id}
          label={calendarLabel(one, calendars)}
          on={!leftOutNow(leftOut, calendars).includes(one.id)}
          onWord={calendarSwitch.on}
          offWord={calendarSwitch.off}
          onChange={(isShown) =>
            onChange(
              isShown ? leftOut.filter((out) => !leftOutNow([out], calendars).includes(one.id)) : [...leftOut, one],
            )
          }
        />
      ))}
    </>
  );
}

/** Your day (docs/specs/021-your-whole-morning.md): the appointments and the weather, each on or off. */
export function YourDayScreen({
  calendar = phoneCalendar,
  store = yourDayStore,
  weather = weatherDesk,
}: {
  calendar?: PhoneCalendar | null;
  store?: YourDayStore;
  weather?: Pick<WeatherDesk, "phone" | "store">;
}): React.JSX.Element {
  const { isOn, leftOut } = useKept(store);
  const [permission, setPermission] = useState<CalendarPermission>(() => calendar?.permission() ?? "refused");
  const [problem, setProblem] = useState<string | null>(null);
  // The reader may have been to Settings.
  useWhenActive(() => setPermission(calendar?.permission() ?? "refused"), "");

  const save = async (change: Partial<YourDay>): Promise<void> => {
    setProblem(null);
    try {
      await store.change((current) => ({ ...current, ...change }));
    } catch (cause) {
      console.error("A change to Your day was undone", cause);
      setProblem(yourDayNotSaved);
    }
  };
  const turn = async (on: boolean): Promise<void> => {
    if (on && calendar !== null) {
      try {
        setPermission(await calendar.askPermission());
      } catch (cause) {
        console.error("iOS did not ask for the calendar", cause);
        setProblem(askingFailed);
        return;
      }
    }
    await save({ isOn: on });
  };

  return (
    <EditorPage
      back={{ label: doneLabel, onPress: () => router.back() }}
      title={yourDayTitle}
      line={yourDayLine}
      testID="your-day"
    >
      {weather.phone === null ? null : <WeatherChoice phone={weather.phone} store={weather.store} />}
      <View style={styles.switch}>
        <WordSwitch
          label={showSwitch.label}
          // On a new phone the choice can come back from a backup without iOS's permission.
          on={isOn && permission !== "notAsked"}
          onWord={showSwitch.on}
          offWord={showSwitch.off}
          onChange={turn}
        />
        {problem === null ? null : <Type role="summary">{problem}</Type>}
        {permission === "notAsked" ? (
          <Type role="summary" tone="muted">
            {beforeAsking}
          </Type>
        ) : null}
        {isOn && permission === "refused" ? (
          <>
            <Type role="summary">{calendarRefused}</Type>
            <TextLink label={openSettingsLabel} onPress={openSettings} />
          </>
        ) : null}
      </View>
      {isOn && permission === "allowed" && calendar !== null ? (
        <Calendars calendar={calendar} leftOut={leftOut} onChange={(changed) => save({ leftOut: changed })} />
      ) : null}
    </EditorPage>
  );
}

const styles = StyleSheet.create({
  switch: { marginTop: space.l, gap: space.s },
});
