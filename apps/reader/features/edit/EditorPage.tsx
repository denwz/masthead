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
  return (
    <View style={[styles.page, { backgroundColor: palette.paper }]} onAccessibilityEscape={back.onPress}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
        keyboardShouldPersistTaps="handled"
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
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: space.l, paddingTop: space.m },
  line: { marginTop: space.xs },
});
