import { articleMeasure, Rule, space, TextLink, Type, usePalette } from "@slowpaper/ui";
import Constants from "expo-constants";
import { router } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { showPublisherPage } from "../article/PublisherPage";
import { doneLabel } from "../edit/EditWords";
import {
  appName,
  letterUrl,
  licencesWords,
  pageFailed,
  privacyPolicy,
  supportAddress,
  tagline,
  termsOfUse,
  typefaces,
  versionLine,
  writeToTheEditor,
} from "./AboutWords";
import { closeAbout } from "./CloseAbout";

/** "Write to the editor", an email to the support address; without a mail app, the address to copy (item 3). */
function Letter({ url }: { url: string }): React.JSX.Element {
  const [hasNoMailApp, setHasNoMailApp] = useState(false);
  const write = async (): Promise<void> => {
    try {
      await Linking.openURL(url);
    } catch (cause) {
      console.info("No app opened the email to the editor", cause);
      AccessibilityInfo.announceForAccessibility(writeToTheEditor.noMailApp);
      setHasNoMailApp(true);
    }
  };
  return (
    <View style={styles.letter}>
      <Type role="headline" accessibilityRole="header" style={styles.centred}>
        {writeToTheEditor.heading}
      </Type>
      <Type role="summary" tone="muted" style={styles.centred}>
        {writeToTheEditor.line}
      </Type>
      {hasNoMailApp ? (
        <Type role="sectionLabel" selectable style={[styles.centred, styles.address]}>
          {supportAddress}
        </Type>
      ) : (
        <TextLink label={supportAddress} onPress={write} align="centre" />
      )}
      <Type role="credit" tone={hasNoMailApp ? "ink" : "muted"} style={[styles.centred, styles.note]}>
        {hasNoMailApp ? writeToTheEditor.noMailApp : writeToTheEditor.note}
      </Type>
    </View>
  );
}

function Links(): React.JSX.Element {
  const palette = usePalette();
  const [problem, setProblem] = useState<string | null>(null);
  const open = async (url: string): Promise<void> => {
    setProblem(null);
    try {
      await showPublisherPage(url, {
        controlsColor: palette.accent,
        toolbarColor: palette.paper,
        dismissButtonStyle: "close",
      });
    } catch (cause) {
      console.error(`The page did not open: ${url}`, cause);
      AccessibilityInfo.announceForAccessibility(pageFailed);
      setProblem(pageFailed);
    }
  };
  return (
    <View style={styles.links}>
      <TextLink label={privacyPolicy.label} onPress={() => open(privacyPolicy.url)} align="centre" />
      <TextLink label={termsOfUse.label} onPress={() => open(termsOfUse.url)} align="centre" />
      <TextLink label={licencesWords.title} onPress={() => router.push("/licences")} align="centre" />
      {problem === null ? null : (
        <Type role="credit" style={styles.centred}>
          {problem}
        </Type>
      )}
    </View>
  );
}

/** About Slowpaper (docs/specs/012-launch-essentials.md, item 2): the back page, in a modal over whatever opened it. */
export function AboutScreen({
  appVersion = Constants.expoConfig?.version ?? "unknown",
  iosVersion = String(Platform.Version),
}: {
  /** app.json's version, which the build puts in the app; tests pass their own. */
  appVersion?: string;
  /** The phone's iOS; tests pass their own. */
  iosVersion?: string;
}): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
      onAccessibilityEscape={closeAbout}
      testID="about"
    >
      <TextLink label={doneLabel} onPress={closeAbout} role="button" />
      <Type
        role="masthead"
        accessibilityRole="header"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.centred, styles.name]}
      >
        {appName}
      </Type>
      <Rule weight="heavy" tone="ink" />
      <Type role="standfirst" style={[styles.centred, styles.tagline]}>
        {tagline}
      </Type>
      <Letter url={letterUrl(appVersion, iosVersion)} />
      <Rule />
      <Links />
      <Rule />
      <View style={styles.colophon}>
        <Type role="credit" tone="muted" style={styles.centred}>
          {typefaces}
        </Type>
        <Type role="credit" tone="muted" style={styles.centred}>
          {versionLine(appVersion)}
        </Type>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    width: "100%",
    maxWidth: articleMeasure,
    alignSelf: "center",
    paddingHorizontal: space.l,
    paddingTop: space.m,
  },
  centred: { textAlign: "center" },
  name: { marginTop: space.l, marginBottom: space.m },
  tagline: { marginTop: space.l },
  letter: { marginVertical: space.xxl, gap: space.xs },
  note: { paddingHorizontal: space.xl },
  address: { paddingVertical: space.m },
  links: { paddingVertical: space.m },
  colophon: { marginTop: space.xl, gap: space.s },
});
