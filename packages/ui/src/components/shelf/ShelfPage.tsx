import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { pressedOpacity, space } from "../../tokens/Layout";
import { nameplateOverhang, nameplateRole } from "../../tokens/Nameplate";
import { usePalette } from "../../tokens/Palette";
import { ImageWell } from "../edition/ImageWell";
import { Rule } from "../Rule";
import { Type } from "../Type";

/** Width of the accent frame around the Paper being read (spec 007, decision 10). */
const currentFrameWidth = 2;

/** A mini front page is this much taller than it is wide, like a folded newspaper. */
const pageProportion = 1.3;

export type ShelfFrontPageView = {
  dateLine: string;
  headline: string;
  standfirst: string | null;
  /** The lead's source, credited under it at every text size, as the Edition credits it (tenet 8). */
  source: string;
  /** The lead's picture, drawn by the app inside the well; null when the lead has none. */
  picture: ReactNode | null;
  /** The next stories' headlines, two at most. */
  next: string[];
};

export type ShelfPageProps = {
  name: string;
  description: string;
  /** Null when there is no front page to show, such as offline on first launch (decision 9). */
  frontPage: ShelfFrontPageView | null;
  /** Framed in the accent: the Paper being read. */
  current: boolean;
  /** Read as one stop by VoiceOver: the name, whether it is being read, the description, the lead and its source. */
  accessibilityLabel: string;
  width: number;
  /** At the largest text sizes the page keeps only the lead headline, whole (decision 8). */
  large: boolean;
  onPress: () => void;
};

function FrontPage({ frontPage, large }: { frontPage: ShelfFrontPageView; large: boolean }): React.JSX.Element {
  return (
    <>
      {frontPage.picture === null ? null : <ImageWell>{frontPage.picture}</ImageWell>}
      <View style={styles.lead}>
        <Type role="headline" numberOfLines={large ? undefined : 4}>
          {frontPage.headline}
        </Type>
        {large || frontPage.standfirst === null ? null : (
          <Type role="summary" numberOfLines={3}>
            {frontPage.standfirst}
          </Type>
        )}
        <Type role="credit" tone="muted">
          {frontPage.source}
        </Type>
      </View>
      {large ? null : (
        <View style={styles.columns}>
          {frontPage.next.map((headline) => (
            <View key={headline} style={styles.column}>
              <Rule />
              <Type role="headlineBrief" numberOfLines={4}>
                {headline}
              </Type>
            </View>
          ))}
        </View>
      )}
    </>
  );
}

/** One Paper on the shelf: today's front page in miniature, and one tap to read it. */
export function ShelfPage({
  name,
  description,
  frontPage,
  current,
  accessibilityLabel,
  width,
  large,
  onPress,
}: ShelfPageProps): React.JSX.Element {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.page,
        {
          width,
          minHeight: large ? undefined : width * pageProportion,
          borderColor: current ? palette.accent : palette.rule,
          borderWidth: current ? currentFrameWidth : StyleSheet.hairlineWidth,
          backgroundColor: palette.paper,
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.masthead}>
        <Type
          role={nameplateRole(name, "small")}
          sizeScale={0.9}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[nameplateOverhang, styles.centred]}
        >
          {name}
        </Type>
        {frontPage === null ? null : (
          <Type role="dateline" tone="muted" style={styles.centred}>
            {frontPage.dateLine}
          </Type>
        )}
      </View>
      <Rule weight="heavy" tone="ink" />
      {frontPage === null ? (
        <View style={styles.empty}>
          <Type role="standfirst" style={styles.centred}>
            {description}
          </Type>
        </View>
      ) : (
        <FrontPage frontPage={frontPage} large={large} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.m, gap: space.m },
  pressed: { opacity: pressedOpacity },
  masthead: { gap: space.xs, paddingVertical: space.s },
  centred: { textAlign: "center" },
  lead: { gap: space.s },
  columns: { flexDirection: "row", gap: space.m },
  column: { flex: 1, gap: space.s },
  empty: { flex: 1, justifyContent: "center", paddingHorizontal: space.s },
});
