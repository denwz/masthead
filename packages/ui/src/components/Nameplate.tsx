import { StyleSheet, View } from "react-native";

import { nameplateRoom } from "../tokens/Nameplate";
import { Type, type TypeProps } from "./Type";

export type NameplateProps = Omit<TypeProps, "role" | "tone" | "children"> & {
  paperName: string;
  size: "large" | "small";
};

/**
 * A Paper's name. Some letters reach past their own width, and iOS cuts off what is drawn outside a text's box. So
 * the box is wider than the letters need, and the view around it takes that room back.
 */
export function Nameplate({ paperName, size, style, ...type }: NameplateProps): React.JSX.Element {
  return (
    <View style={styles.around}>
      <Type {...type} role={size === "large" ? "masthead" : "mastheadSmall"} style={[styles.name, style]}>
        {paperName}
      </Type>
    </View>
  );
}

const styles = StyleSheet.create({
  around: { marginHorizontal: -nameplateRoom },
  name: { textAlign: "center", paddingHorizontal: nameplateRoom },
});
