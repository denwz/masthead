import { articleMeasure, PaperScreen, Rule, space, StateMessage, Type } from "@slowpaper/ui";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { readPayloads } from "../../modules/slowpaper-metrics";
import {
  covers,
  intro,
  madeOn,
  type Measurement,
  measurements,
  noReadings,
  readingsFailed,
  tapMeasurements,
  tapTimings,
  title,
} from "./DiagnosticsWords";
import { type Reading, readingsOf } from "./Readings";
import { readTapTimings } from "./TapTimer";
import { type TapTiming, type TimingSummary, timingSummary } from "./TapTimings";

type ReadingsState = { kind: "loading" } | { kind: "ready"; readings: Reading[] } | { kind: "error" };

function useReadings(read: () => Promise<string[]>): { state: ReadingsState; retry: () => void } {
  const [state, setState] = useState<ReadingsState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    read().then(
      (payloads) => {
        if (isCurrent) {
          setState({ kind: "ready", readings: readingsOf(payloads) });
        }
      },
      (cause: unknown) => {
        console.error("The MetricKit readings could not be read", cause);
        if (isCurrent) {
          setState({ kind: "error" });
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [read, attempt]);
  return {
    state,
    retry: () => {
      setState({ kind: "loading" });
      setAttempt((previous) => previous + 1);
    },
  };
}

function MeasurementLine({ measurement, context }: { measurement: Measurement; context: string }): React.JSX.Element {
  return (
    <View
      accessible
      accessibilityLabel={`${measurement.label}: ${measurement.value}. ${context}.`}
      style={styles.measurement}
    >
      <Type role="credit" tone="muted">
        {measurement.label}
      </Type>
      <Type role="summary">{measurement.value}</Type>
    </View>
  );
}

type TimingsState = { kind: "loading" } | { kind: "ready"; summary: TimingSummary | null } | { kind: "error" };

/** How fast stories opened on this phone, from the app's own timer (spec 006, item 7). */
function TapTimingsBlock({ read }: { read: () => Promise<TapTiming[]> }): React.JSX.Element | null {
  const [state, setState] = useState<TimingsState>({ kind: "loading" });
  useEffect(() => {
    let isCurrent = true;
    read().then(
      (timings) => {
        if (isCurrent) {
          setState({ kind: "ready", summary: timingSummary(timings) });
        }
      },
      (cause: unknown) => {
        console.error("The tap-to-article timings could not be read", cause);
        if (isCurrent) {
          setState({ kind: "error" });
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [read]);
  if (state.kind === "loading") {
    return null;
  }
  return (
    <View style={styles.reading}>
      <Rule />
      <Type role="sectionLabel" style={styles.days}>
        {tapTimings.title}
      </Type>
      {state.kind === "error" ? (
        <Type role="summary" style={styles.measurement}>
          {tapTimings.failed}
        </Type>
      ) : null}
      {state.kind === "ready" && state.summary === null ? (
        <Type role="summary" style={styles.measurement}>
          {tapTimings.none}
        </Type>
      ) : null}
      {state.kind === "ready" && state.summary !== null
        ? tapMeasurements(state.summary).map((measurement) => (
            <MeasurementLine key={measurement.label} measurement={measurement} context={tapTimings.title} />
          ))
        : null}
    </View>
  );
}

function ReadingBlock({ reading }: { reading: Reading }): React.JSX.Element {
  const days = covers(reading);
  return (
    <View style={styles.reading}>
      <Rule />
      <Type role="sectionLabel" style={styles.days}>
        {days}
      </Type>
      {measurements(reading).map((measurement) => (
        <MeasurementLine key={measurement.label} measurement={measurement} context={days} />
      ))}
      <Type role="credit" tone="muted">
        {madeOn(reading)}
      </Type>
    </View>
  );
}

/** The TestFlight diagnostics screen (spec 005, item 8): this phone's MetricKit readings, kept on the phone. */
export function DiagnosticsScreen({
  read = readPayloads,
  readTimings = readTapTimings,
}: {
  /** Where the payloads come from; tests pass their own. */
  read?: () => Promise<string[]>;
  /** Where the tap-to-article timings come from; tests pass their own. */
  readTimings?: () => Promise<TapTiming[]>;
}): React.JSX.Element {
  const { state, retry } = useReadings(read);
  return (
    <PaperScreen>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={styles.column}>
          <Type role="sectionTitle" accessibilityRole="header">
            {title}
          </Type>
          {state.kind === "loading" ? null : (
            <Type role="summary" style={styles.intro}>
              {intro}
            </Type>
          )}
          <TapTimingsBlock read={readTimings} />
          {state.kind === "error" ? (
            <StateMessage
              title={readingsFailed.title}
              body={readingsFailed.body}
              action={{ label: readingsFailed.action, onPress: retry }}
            />
          ) : null}
          {state.kind === "ready" && state.readings.length === 0 ? (
            <StateMessage title={noReadings.title} body={noReadings.body} />
          ) : null}
          {state.kind === "ready"
            ? state.readings.map((reading, index) => (
                <ReadingBlock key={`${reading.from ?? "unknown"}-${index}`} reading={reading} />
              ))
            : null}
        </View>
      </ScrollView>
    </PaperScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: space.l, paddingBottom: space.xxl },
  column: { width: "100%", maxWidth: articleMeasure, alignSelf: "center", paddingHorizontal: space.l },
  intro: { marginTop: space.s },
  reading: { marginTop: space.l },
  days: { marginTop: space.m },
  measurement: { marginTop: space.m },
});
