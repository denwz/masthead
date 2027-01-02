import type { Weather } from "@slowpaper/core";
import { EditorField, space, TextLink, Type, WordSwitch } from "@slowpaper/ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import type { LocationPermission } from "../../modules/slowpaper-weather";
import { useKept } from "../app-shell/KeptStore";
import { openSettings } from "../app-shell/Settings";
import { useWhenActive } from "../app-shell/useWhenActive";
import { openSettingsLabel } from "../notification/NotificationWords";
import { withinHalfAMinute } from "./HalfAMinute";
import type { PhoneWeather } from "./PhoneWeather";
import type { WeatherStore } from "./WeatherStore";
import {
  askingWhereFailed,
  beforeAskingWhere,
  chooseTown,
  findingTown,
  findTown,
  locationRefused,
  placeForgotten,
  placeRefused,
  townFailed,
  townField,
  townNotFound,
  useLocation,
  weatherHere,
  weatherIn,
  weatherSwitch,
  whoFinds,
} from "./WeatherWords";
import { yourDayNotSaved } from "./YourDayWords";

/** The weather on the Your day page (docs/specs/021-your-whole-morning.md, step 4): on or off, and for which place. */
export function WeatherChoice({ phone, store }: { phone: PhoneWeather; store: WeatherStore }): React.JSX.Element {
  const { isOn, town } = useKept(store);
  const [permission, setPermission] = useState<LocationPermission>(phone.permission);
  const [problem, setProblem] = useState<string | null>(null);
  /** What the reader types for a town; null while they don't. */
  const [typed, setTyped] = useState<string | null>(null);
  const [isLooking, setLooking] = useState(false);
  // The reader may have been to Settings.
  useWhenActive(() => {
    const now = phone.permission();
    setPermission(now);
    if (now === "allowed") {
      setProblem((said) => (said === locationRefused ? null : said));
    }
  });

  const save = async (weather: Weather): Promise<void> => {
    try {
      await store.change(() => weather);
    } catch (cause) {
      console.error("A change to the weather was undone", cause);
      setProblem(yourDayNotSaved);
    }
  };
  const turnOnHere = async (): Promise<void> => {
    setProblem(null);
    try {
      const answer = await phone.askPermission();
      setPermission(answer);
      if (answer !== "allowed" && town !== null) {
        setProblem(locationRefused);
        return;
      }
    } catch (cause) {
      console.error("iOS did not ask for the location", cause);
      setProblem(askingWhereFailed);
      return;
    }
    await save({ isOn: true, town: null });
  };
  const turn = async (on: boolean): Promise<void> => {
    if (on && town === null) {
      return turnOnHere();
    }
    setProblem(null);
    await save({ isOn: on, town });
  };
  const look = async (): Promise<void> => {
    const words = typed?.trim() ?? "";
    if (words === "" || isLooking) {
      return;
    }
    setProblem(null);
    setLooking(true);
    try {
      const found = await withinHalfAMinute(phone.findTown(words));
      if (found === null) {
        setProblem(townNotFound);
        return;
      }
      setTyped(null);
      await save({ isOn: true, town: found });
    } catch (cause) {
      console.error("The town could not be looked up", cause);
      setProblem(townFailed);
    } finally {
      setLooking(false);
    }
  };

  // On a new phone the choice can come back from a backup without iOS's permission.
  const isShown = isOn && (town !== null || permission !== "notAsked");
  const isRefused = isShown && town === null && permission === "refused";
  return (
    <View style={styles.part}>
      <WordSwitch
        label={weatherSwitch.label}
        on={isShown}
        onWord={weatherSwitch.on}
        offWord={weatherSwitch.off}
        onChange={turn}
      />
      {town === null && permission === "notAsked" ? (
        <Type role="summary" tone="muted">
          {isOn ? placeForgotten : beforeAskingWhere}
        </Type>
      ) : null}
      {isRefused ? (
        <>
          <Type role="summary">{placeRefused}</Type>
          <TextLink label={openSettingsLabel} onPress={openSettings} />
        </>
      ) : null}
      {isShown && !isRefused ? (
        <Type role="summary" tone="muted">
          {town === null ? weatherHere : weatherIn(town.name)}
        </Type>
      ) : null}
      {problem === null ? null : <Type role="summary">{problem}</Type>}
      {typed === null ? (
        <TextLink label={chooseTown} onPress={() => setTyped("")} />
      ) : (
        <>
          <Type role="byline" tone="muted">
            {townField}
          </Type>
          <EditorField label={townField} value={typed} onChangeText={setTyped} onSubmit={look} />
          <Type role="credit" tone="muted">
            {whoFinds}
          </Type>
          <TextLink label={isLooking ? findingTown : findTown} role="button" onPress={look} />
        </>
      )}
      {town === null ? null : <TextLink label={useLocation} role="button" onPress={turnOnHere} />}
    </View>
  );
}

const styles = StyleSheet.create({
  part: { marginTop: space.l, gap: space.s },
});
