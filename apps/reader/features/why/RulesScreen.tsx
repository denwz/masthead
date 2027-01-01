import type { EditionBundle } from "@slowpaper/core";
import { PaperRulesClose, PaperRulesView, space, StateMessage, usePalette } from "@slowpaper/ui";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { shownEdition } from "../edition/CurrentEdition";
import { closeLabel, rulesWords } from "./WhyWords";

/** Words for a rules view opened without an Edition in memory that carries its rules. */
export const noRules = {
  title: "No rules to show",
  body: "Open a story from your latest paper to see the rules it was printed with.",
};

function close(): void {
  router.back();
}

/**
 * The Paper's rules as this Edition was printed with them (item 4), as a modal over the explanation (decision 8).
 * It draws its own paper: PaperScreen's strip over the status bar would cover "Close" inside a modal.
 */
export function RulesScreen({
  shown = shownEdition,
}: {
  /** The Edition in memory, if any; tests pass their own. */
  shown?: () => EditionBundle | null;
}): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const bundle = shown();
  const words = bundle === null ? null : rulesWords(bundle);
  return (
    <View style={[styles.page, { backgroundColor: palette.paper }]} onAccessibilityEscape={close}>
      <PaperRulesClose label={closeLabel} onPress={close} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom }} testID="rules">
        {words === null ? (
          <View style={styles.missing}>
            <StateMessage title={noRules.title} body={noRules.body} />
          </View>
        ) : (
          <PaperRulesView {...words} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  missing: { paddingHorizontal: space.l },
});
