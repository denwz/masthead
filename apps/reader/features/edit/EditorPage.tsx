import { space, TextLink, Type, usePalette } from "@masthead/ui";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
      <View>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.l, paddingTop: space.m },
  line: { marginTop: space.xs },
});
