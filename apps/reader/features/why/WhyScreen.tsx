import { type EditionBundle, findEditionItem, ownPaperId } from "@slowpaper/core";
import { space, StateMessage, usePalette, WhyLedger } from "@slowpaper/ui";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { notInPaper } from "../article/ArticleWords";
import { shownEdition } from "../edition/CurrentEdition";
import { beginEditing } from "../edit/EditSession";
import { editThisPaper } from "../edit/EditWords";
import { closeLabel, closingLine, explanation, rulesLinkLabel, rulesWords, whyHeading, withChanges } from "./WhyWords";

function close(): void {
  router.back();
}

/** The editor at a Section of the reader's own Paper (spec 009, item 5). */
function openSection(sectionId: string): void {
  beginEditing(undefined);
  router.push({ pathname: "/edit/section/[id]", params: { id: sectionId } }, { withAnchor: true });
}

/**
 * The way to the Paper's rules. The reader's own Paper has rules the read-only page does not show, such as
 * what it leaves out, so it opens the editor, which shows them all (spec 009, decision 12).
 */
function rulesLink(bundle: EditionBundle): { label: string; onPress: () => void } | undefined {
  if (bundle.paper.id === ownPaperId) {
    return {
      label: editThisPaper,
      onPress: () => {
        beginEditing(undefined);
        router.push("/edit");
      },
    };
  }
  return rulesWords(bundle) === null
    ? undefined
    : { label: rulesLinkLabel(bundle.paper.name), onPress: () => router.push("/rules") };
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
          rulesLink={rulesLink(bundle)}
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
