import { StyleSheet, View } from "react-native";

import { nameplateRole, nameplateRoom } from "../tokens/Nameplate";
import { Type, type TypeProps } from "./Type";

export type NameplateProps = Omit<TypeProps, "role" | "tone" | "children"> & {
  paperName: string;
  size: "large" | "small";
};

/**
 * A Paper's name. Some letters reach past their own width or the top of the line, and iOS cuts off what is drawn
 * outside a text's box. So the box is larger than the letters need, and the view around it takes that room back.
 */
export function Nameplate({ paperName, size, style, ...type }: NameplateProps): React.JSX.Element {
  return (
    <View style={styles.around}>
      <Type {...type} role={nameplateRole(paperName, size)} style={[styles.name, style]}>
        {paperName}
      </Type>
    </View>
  );
}

const styles = StyleSheet.create({
  around: { marginHorizontal: -nameplateRoom.beside, marginTop: -nameplateRoom.above },
  name: { textAlign: "center", paddingHorizontal: nameplateRoom.beside, paddingTop: nameplateRoom.above },
});
