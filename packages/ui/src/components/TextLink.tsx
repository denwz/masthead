import { Pressable, StyleSheet } from "react-native";

import { pressedOpacity, space, touchTarget } from "../tokens/Layout";
import { Type } from "./Type";

export type TextLinkProps = {
  label: string;
  onPress: () => void;
  /** Centred under the thing it follows, or at the start of the line. */
  align?: "start" | "centre";
};

/** A quiet link in the accent colour: never the screen's primary action. */
export function TextLink({ label, onPress, align = "start" }: TextLinkProps): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={space.s}
      style={({ pressed }) => [styles.link, align === "centre" && styles.centre, pressed && styles.pressed]}
    >
      <Type role="sectionLabel" tone="accent">
        {label}
      </Type>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: touchTarget, justifyContent: "center", alignSelf: "flex-start" },
  centre: { alignSelf: "center" },
  pressed: { opacity: pressedOpacity },
});
