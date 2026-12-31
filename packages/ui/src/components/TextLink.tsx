import { StyleSheet } from "react-native";

import { pressedOpacity, space, touchTarget } from "../tokens/Layout";
import { Type } from "./Type";
import { LinkPressable } from "./UnderPointer";

export type TextLinkProps = {
  label: string;
  /** When the label alone doesn't say what it acts on. */
  accessibilityLabel?: string;
  onPress: () => void;
  /** Centred under the thing it follows, or at the start of the line. */
  align?: "start" | "centre";
  /** Ink for an action that takes something away, such as removing a Section; accent otherwise. */
  tone?: "accent" | "ink";
  /** A button when it acts on the screen rather than going somewhere. */
  role?: "link" | "button";
  /** Press and hold to copy the label, such as an email address. */
  copyable?: boolean;
};

/** Without a long press of its own, a Pressable would also follow the link when the reader lets go. */
function leaveToCopying(): void {}

/** A quiet link in the accent colour: never the screen's primary action. */
export function TextLink({
  label,
  accessibilityLabel,
  onPress,
  align = "start",
  tone = "accent",
  role = "link",
  copyable = false,
}: TextLinkProps): React.JSX.Element {
  return (
    <LinkPressable
      underlines="all"
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={copyable ? leaveToCopying : undefined}
      hitSlop={space.s}
      style={({ pressed }) => [styles.link, align === "centre" && styles.centre, pressed && styles.pressed]}
    >
      <Type
        role="sectionLabel"
        tone={tone}
        selectable={copyable}
        style={[copyable && styles.copyable, align === "centre" && styles.centredLabel]}
      >
        {label}
      </Type>
    </LinkPressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: touchTarget, justifyContent: "center", alignSelf: "flex-start" },
  copyable: { paddingVertical: space.m },
  centre: { alignSelf: "center" },
  centredLabel: { textAlign: "center" },
  pressed: { opacity: pressedOpacity },
});
