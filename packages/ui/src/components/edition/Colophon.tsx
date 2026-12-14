import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type ColophonProps = {
  paperName: string;
  /** Closes the Edition, such as "That's the paper for Monday, 14 December." */
  line: string;
  nextLine: string;
  /** What the Edition held. Left out on a quiet day. */
  detail?: string;
};

export function Colophon({ paperName, line, nextLine, detail }: ColophonProps): React.JSX.Element {
  return (
    <View style={styles.colophon} accessibilityRole="summary">
      <Rule weight="heavy" tone="ink" />
      <View style={styles.body}>
        <Type role="mastheadSmall" style={styles.centred}>
          {paperName}
        </Type>
        <Type role="headline" style={[styles.centred, styles.spaced]}>
          {line}
        </Type>
        <Type role="standfirst" style={styles.centred}>
          {nextLine}
        </Type>
        {detail ? (
          <Type role="credit" tone="muted" style={[styles.centred, styles.spaced]}>
            {detail}
          </Type>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  colophon: { marginTop: space.xxl },
  body: { alignItems: "center", gap: space.s, paddingTop: space.xxl, paddingBottom: space.xxl * 2 },
  spaced: { marginTop: space.l },
  centred: { textAlign: "center" },
});
