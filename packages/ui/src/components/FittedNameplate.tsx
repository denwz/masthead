import { useState } from "react";
import { type LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from "react-native";

import { typeRoles } from "../tokens/TypeRoles";
import { Nameplate } from "./Nameplate";
import { Type } from "./Type";

/**
 * The smallest a long Paper name gets, in points at the default text size. Past it the name is cut short with an
 * ellipsis, so it stays on one line (spec 004, decision 7).
 */
const smallestName = 26;

/** A name gets this share of the paper's width, because a last "f" reaches past its own. */
const nameShare = 0.98;

/** Wide enough that the measuring copy of any Paper name sets on one line. */
const measuringWidth = 10_000;

export type FittedNameplateProps = {
  paperName: string;
  /** How many times larger than its role the name may get. */
  largest?: number;
};

/** A page's own name, on one line, as large as its role and the page's width allow. */
export function FittedNameplate({ paperName, largest = 1 }: FittedNameplateProps): React.JSX.Element {
  const [availableWidth, setAvailableWidth] = useState(0);
  const [nameWidth, setNameWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const { size, maxScale = fontScale } = typeRoles.masthead;
  const smallest = smallestName / size / Math.min(fontScale, maxScale);
  const measured = availableWidth > 0 && nameWidth > 0;
  const fitting = measured ? (nameShare * availableWidth) / nameWidth : largest;
  return (
    <View onLayout={(event: LayoutChangeEvent) => setAvailableWidth(event.nativeEvent.layout.width)}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.measuring}
      >
        <Type role="masthead" onLayout={(event: LayoutChangeEvent) => setNameWidth(event.nativeEvent.layout.width)}>
          {paperName}
        </Type>
      </View>
      <Nameplate
        paperName={paperName}
        size="large"
        accessibilityRole="header"
        // A browser doesn't shrink a text to fit, so the name is set at the size it was measured to need. iOS
        // shrinks it until then.
        adjustsFontSizeToFit={fitting >= smallest}
        minimumFontScale={smallest / largest}
        sizeScale={Math.min(largest, Math.max(fitting, smallest))}
        numberOfLines={1}
        ellipsizeMode="tail"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  measuring: { position: "absolute", top: 0, left: 0, width: measuringWidth, flexDirection: "row", opacity: 0 },
});
