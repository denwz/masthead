import { space, StateMessage, TextLink, Type, usePalette } from "@slowpaper/ui";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { useEditProblem } from "./EditSession";
import { doneLabel, noPaper } from "./EditWords";

/**
 * One page of the editor, in a modal with its own paper (decision 10): the way back above the title, and
 * the page's parts below. The escape gesture goes back too.
 */
export function EditorPage({
  back,
  title,
  line,
  children,
  testID,
}: {
  back: { label: string; onPress: () => void };
  title: string;
  /** Under the title, in the muted ink. */
  line?: string;
  children: ReactNode;
  testID?: string;
}): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const problem = useEditProblem();
  // A form sheet collapses a flex View at its root, so the scroll view is the root.
  return (
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
      keyboardShouldPersistTaps="handled"
      onAccessibilityEscape={back.onPress}
      testID={testID}
    >
      <TextLink label={back.label} onPress={back.onPress} role="button" />
      <Type role="sectionTitle" accessibilityRole="header">
        {title}
      </Type>
      {line === undefined ? null : (
        <Type role="summary" tone="muted" style={styles.line}>
          {line}
        </Type>
      )}
      {problem === null ? null : (
        <Type role="summary" tone="ink" style={styles.line}>
          {problem}
        </Type>
      )}
      <View>{children}</View>
    </ScrollView>
  );
}

/** Every page of the editor when there is no Paper to edit: the reader's own was put aside, or none was copied. */
export function NoPaper(): React.JSX.Element {
  const palette = usePalette();
  return (
    <ScrollView style={{ backgroundColor: palette.paper }} contentContainerStyle={styles.noPaper}>
      <StateMessage
        title={noPaper.title}
        body={noPaper.body}
        action={{ label: doneLabel, onPress: () => router.back() }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  noPaper: { flexGrow: 1, justifyContent: "center", paddingHorizontal: space.l },
  content: { paddingHorizontal: space.l, paddingTop: space.m },
  line: { marginTop: space.xs },
});
