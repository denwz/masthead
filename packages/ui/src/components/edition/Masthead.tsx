import { useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { nameplateOverhang, nameplateRole } from "../../tokens/Nameplate";
import { Rule } from "../Rule";
import { Type } from "../Type";

/**
 * The smallest a long Paper name shrinks to; past it the name is cut short with an ellipsis, so the masthead
 * stays on one line (spec 004, decision 7). React Native ignores `minimumFontScale` on iOS and shrinks to fit
 * without a floor, so the masthead measures the name and sets it at this scale itself when shrinking would
 * go further. Until both widths are measured, the name shrinks to fit, so it is never cut short by mistake.
 */
const minimumMastheadScale = 0.75;

/** Wide enough that the measuring copy of any Paper name sets on one line. */
const measuringWidth = 10_000;

export type MastheadProps = {
  paperName: string;
  dateLine: string;
  pageLine?: string;
};

function needsCutting(availableWidth: number, nameWidth: number): boolean {
  return availableWidth > 0 && nameWidth * minimumMastheadScale > availableWidth;
}

export function Masthead({ paperName, dateLine, pageLine }: MastheadProps): React.JSX.Element {
  const [availableWidth, setAvailableWidth] = useState(0);
  const [nameWidth, setNameWidth] = useState(0);
  const role = nameplateRole(paperName, "large");
  const cut = needsCutting(availableWidth, nameWidth);
  return (
    <View style={styles.masthead}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.measuring}
      >
        <Type role={role} onLayout={(event: LayoutChangeEvent) => setNameWidth(event.nativeEvent.layout.width)}>
          {paperName}
        </Type>
      </View>
      <View onLayout={(event: LayoutChangeEvent) => setAvailableWidth(event.nativeEvent.layout.width)}>
        <Type
          role={role}
          accessibilityRole="header"
          adjustsFontSizeToFit={!cut}
          minimumFontScale={minimumMastheadScale}
          sizeScale={cut ? minimumMastheadScale : undefined}
          numberOfLines={1}
          ellipsizeMode="tail"
          style={styles.name}
        >
          {paperName}
        </Type>
      </View>
      <Rule weight="thin" tone="ink" />
      <View style={styles.dateRow}>
        <Type role="dateline">{dateLine}</Type>
        {pageLine ? (
          <Type role="dateline" tone="muted">
            {pageLine}
          </Type>
        ) : null}
      </View>
      <Rule />
    </View>
  );
}

const styles = StyleSheet.create({
  masthead: { paddingTop: space.xl, gap: space.s },
  measuring: { position: "absolute", top: 0, left: 0, width: measuringWidth, flexDirection: "row", opacity: 0 },
  name: { ...nameplateOverhang, textAlign: "center" },
  dateRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: space.l },
});
