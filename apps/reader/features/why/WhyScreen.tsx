import { type EditionBundle, findEditionItem } from "@masthead/core";
import { space, StateMessage, usePalette, WhyLedger } from "@masthead/ui";
import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { notInPaper } from "../article/ArticleWords";
import { shownEdition } from "../edition/CurrentEdition";
import { beginEditing } from "../edit/EditSession";
import { closeLabel, closingLine, explanation, rulesLinkLabel, rulesWords, whyHeading, withChanges } from "./WhyWords";

function close(): void {
  router.back();
}

/** The editor at a Section of the reader's own Paper (spec 009, item 5). */
function openSection(sectionId: string): void {
  beginEditing(undefined);
  router.push({ pathname: "/edit/section/[id]", params: { id: sectionId } });
}

/**
 * "Why is this here?" as a sheet over the story (docs/specs/008-why-is-this-here.md, item 1 and decision 5). It
 * reads the Edition in memory and nothing else, so it opens offline and at once. Opening it is never recorded.
 */
export function WhyScreen({
  storyKey,
  shown = shownEdition,
}: {
  storyKey: string;
  /** The Edition in memory, if any; tests pass their own. */
  shown?: () => EditionBundle | null;
}): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const bundle = shown();
  const item = bundle === null ? null : findEditionItem(bundle, storyKey);
  return (
    // The ScrollView is the sheet's root: a flex: 1 wrapper collapses to nothing inside a form sheet.
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={{ paddingBottom: insets.bottom }}
      onAccessibilityEscape={close}
      testID="why"
    >
      {bundle !== null && item !== null ? (
        <WhyLedger
          heading={whyHeading}
          headline={item.article.title}
          lines={withChanges(bundle, item, explanation(bundle, item), openSection)}
          closing={closingLine}
          rulesLink={
            rulesWords(bundle) === null
              ? undefined
              : { label: rulesLinkLabel(bundle.paper.name), onPress: () => router.push("/rules") }
          }
        />
      ) : (
        <View style={styles.missing}>
          <StateMessage
            title={notInPaper.title}
            body={notInPaper.body}
            action={{ label: closeLabel, onPress: close }}
          />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  missing: { paddingHorizontal: space.l },
});
