import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { TextLink } from "../TextLink";
import { Type } from "../Type";

export type StoryEndProps = {
  /** Who wrote the story and where it first appeared, up to the licence's name. */
  credit: string;
  licence: { name: string; onPress: () => void };
  /** What else there is to say about its pictures, a sentence each. */
  notes?: readonly string[];
  /** "See it at …", the quiet way to the publisher's page. */
  link: { label: string; onPress: () => void };
};

/** The end of a story printed whole: its credit, its licence and the way to the original (spec 014, item 2). */
export function StoryEnd({ credit, licence, notes = [], link }: StoryEndProps): React.JSX.Element {
  return (
    <View style={styles.end}>
      <Rule />
      <Type role="storyCredit" tone="muted" style={styles.credit}>
        {credit}{" "}
        <Type role="storyCredit" tone="accent" accessibilityRole="link" onPress={licence.onPress}>
          {licence.name}
        </Type>
        .{notes.map((note) => ` ${note}`).join("")}
      </Type>
      <View style={styles.link}>
        <TextLink label={link.label} align="centre" onPress={link.onPress} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  end: { marginTop: space.xxl },
  credit: { marginTop: space.l },
  link: { marginTop: space.s },
});
