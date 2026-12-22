import { Pressable, StyleSheet, View } from "react-native";

import { pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type ColophonProps = {
  paperName: string;
  /** Closes the Edition, such as "That's the paper for Monday, 14 December." */
  line: string;
  nextLine: string;
  /** A quiet link right under the next line, "Change the time" (docs/specs/010-your-morning.md, decision 5). */
  nextAction?: ColophonAction;
  /** What the Edition held. Left out on a quiet day. */
  detail?: string;
  /** Quiet links after the colophon, such as "Read another paper" (spec 007, item 6) and "Edit this paper" (spec 009). */
  actions?: ColophonAction[];
};

export type ColophonAction = { label: string; onPress: () => void };

export function Colophon({
  paperName,
  line,
  nextLine,
  nextAction,
  detail,
  actions = [],
}: ColophonProps): React.JSX.Element {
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
        {nextAction ? (
          <Pressable
            accessibilityRole="link"
            onPress={nextAction.onPress}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Type role="sectionLabel" tone="accent" style={styles.centred}>
              {nextAction.label}
            </Type>
          </Pressable>
        ) : null}
        {detail ? (
          <Type role="credit" tone="muted" style={[styles.centred, styles.spaced]}>
            {detail}
          </Type>
        ) : null}
        {actions.map((action, index) => (
          <Pressable
            key={action.label}
            accessibilityRole="link"
            onPress={action.onPress}
            style={({ pressed }) => [styles.action, index === 0 && styles.firstAction, pressed && styles.pressed]}
          >
            <Type role="sectionLabel" tone="accent" style={styles.centred}>
              {action.label}
            </Type>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  colophon: { marginTop: space.xxl },
  body: { alignItems: "center", gap: space.s, paddingTop: space.xxl, paddingBottom: space.xxl * 2 },
  spaced: { marginTop: space.l },
  centred: { textAlign: "center" },
  action: { minHeight: touchTarget, justifyContent: "center", paddingHorizontal: space.l },
  firstAction: { marginTop: space.s },
  pressed: { opacity: pressedOpacity },
});
