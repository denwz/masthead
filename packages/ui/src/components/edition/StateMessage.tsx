import { Pressable, StyleSheet, View } from "react-native";

import { buttonCornerRadius, pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Type } from "../Type";

export type StateMessageAction = {
  label: string;
  onPress: () => void;
};

export type StateMessageProps = {
  title: string;
  body: string;
  action?: StateMessageAction;
};

/** The whole page when there is no Edition to print: a quiet day, an error, or offline without a saved one. */
export function StateMessage({ title, body, action }: StateMessageProps): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={styles.message}>
      <Type role="sectionTitle" accessibilityRole="header" style={styles.centred}>
        {title}
      </Type>
      <Type role="standfirst" style={styles.centred}>
        {body}
      </Type>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          style={({ pressed }) => [styles.button, { backgroundColor: palette.accent }, pressed && styles.pressed]}
        >
          <Type role="sectionLabel" tone="paper" style={styles.centred}>
            {action.label}
          </Type>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  message: { alignItems: "center", gap: space.m, paddingTop: space.xxl * 2, paddingHorizontal: space.m },
  centred: { textAlign: "center" },
  button: {
    marginTop: space.l,
    minHeight: touchTarget,
    paddingHorizontal: space.xl,
    paddingVertical: space.m,
    justifyContent: "center",
    borderRadius: buttonCornerRadius,
  },
  pressed: { opacity: pressedOpacity },
});
