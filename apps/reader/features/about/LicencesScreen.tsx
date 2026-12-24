import { articleMeasure, space, TextLink, Type, usePalette } from "@slowpaper/ui";
import { FlashList } from "@shopify/flash-list";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { doneLabel } from "../edit/EditWords";
import { licencesWords } from "./AboutWords";
import { closeAbout } from "./CloseAbout";
import { readLicences } from "./LicencesFile";

/** Starts the line that names the projects a licence covers, as scripts/write-licences.mjs writes it. */
const namesMark = "# ";

function paragraphsOf(text: string): string[] {
  return text.trim().split(/\n{2,}/);
}

function Paragraph({ text }: { text: string }): React.JSX.Element {
  return text.startsWith(namesMark) ? (
    <Type role="headlineBrief" accessibilityRole="header" style={styles.names}>
      {text.slice(namesMark.length)}
    </Type>
  ) : (
    <Type role="summary" tone="muted" style={styles.paragraph}>
      {text}
    </Type>
  );
}

/**
 * The licences of the typefaces and open-source code in the app, read from a file that ships with it
 * (docs/specs/012-launch-essentials.md, item 2). A list, because the text is longer than a day's paper.
 */
export function LicencesScreen({
  read = readLicences,
}: {
  /** Where the text comes from; tests pass their own. */
  read?: () => Promise<string>;
}): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    read().then(
      (text) => {
        if (isCurrent) {
          setParagraphs(paragraphsOf(text));
        }
      },
      (cause: unknown) => {
        console.error("The licences could not be read", cause);
        if (isCurrent) {
          setFailed(true);
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [read]);
  return (
    <View style={[styles.page, { backgroundColor: palette.paper }]} onAccessibilityEscape={closeAbout}>
      <View style={styles.column}>
        <TextLink label={doneLabel} onPress={closeAbout} role="button" />
      </View>
      <FlashList
        data={paragraphs}
        keyExtractor={(_, index) => String(index)}
        getItemType={(text) => (text.startsWith(namesMark) ? "names" : "paragraph")}
        renderItem={({ item }) => (
          <View style={styles.column}>
            <Paragraph text={item} />
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.column}>
            <Type role="sectionTitle" accessibilityRole="header">
              {licencesWords.title}
            </Type>
            <Type role="summary" style={styles.line}>
              {failed ? licencesWords.failed : licencesWords.line}
            </Type>
          </View>
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}
        testID="licences"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: space.m },
  column: { width: "100%", maxWidth: articleMeasure, alignSelf: "center", paddingHorizontal: space.l },
  line: { marginTop: space.xs },
  names: { marginTop: space.xxl },
  paragraph: { marginTop: space.m },
});
