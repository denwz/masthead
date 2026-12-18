import { articleMeasure, PaperScreen, Rule, space, StateMessage, Type } from "@masthead/ui";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { readPayloads } from "../../modules/masthead-metrics";
import { covers, intro, madeOn, measurements, noReadings, readingsFailed, title } from "./DiagnosticsWords";
import { type Reading, readingsOf } from "./Readings";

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

function ReadingBlock({ reading }: { reading: Reading }): React.JSX.Element {
  const days = covers(reading);
  return (
    <View style={styles.reading}>
      <Rule />
      <Type role="sectionLabel" style={styles.days}>
        {days}
      </Type>
      {measurements(reading).map((measurement) => (
        <View
          key={measurement.label}
          accessible
          accessibilityLabel={`${measurement.label}: ${measurement.value}. ${days}.`}
          style={styles.measurement}
        >
          <Type role="credit" tone="muted">
            {measurement.label}
          </Type>
          <Type role="summary">{measurement.value}</Type>
        </View>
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
}: {
  /** Where the payloads come from; tests pass their own. */
  read?: () => Promise<string[]>;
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
