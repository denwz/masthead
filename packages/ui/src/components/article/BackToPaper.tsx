import { Pressable, StyleSheet } from "react-native";

import { pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { Nameplate } from "../Nameplate";

export type BackToPaperProps = {
  paperName: string;
  onPress: () => void;
};

/** The Paper's name small above a story: the way back to the Edition. */
export function BackToPaper({ paperName, onPress }: BackToPaperProps): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Back to ${paperName}`}
      onPress={onPress}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}
    >
      <Nameplate paperName={paperName} size="small" sizeScale={0.75} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { minHeight: touchTarget, justifyContent: "center", alignItems: "center", paddingVertical: space.s },
  pressed: { opacity: pressedOpacity },
});
