import { type ReactNode, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from "react-native";

import { space } from "../../tokens/Layout";
import { nameplateRole } from "../../tokens/Nameplate";
import { typeRoles } from "../../tokens/TypeRoles";
import { Rule } from "../Rule";
import { Nameplate } from "../Nameplate";
import { Type } from "../Type";

/**
 * The smallest a long Paper name shrinks to, as a share of its size at the default text size. The reader's text
 * size doesn't change it, so a name that is whole at the default size is whole at every size. Past it the name is
 * cut short with an ellipsis, so the masthead stays on one line (spec 004, decision 7). React Native ignores
 * `minimumFontScale` on iOS and shrinks to fit without a floor, so the masthead measures the name and sets it at
 * this size itself when shrinking would go further. Until both widths are measured, the name shrinks to fit, so it
 * is never cut short by mistake.
 */
const smallestName = 0.65;

/** Wide enough that the measuring copy of any Paper name sets on one line. */
const measuringWidth = 10_000;

export type MastheadProps = {
  paperName: string;
  dateLine: string;
  pageLine?: string;
  /** On a wide page: how many times larger the name is, the drawings beside it, and what the paper holds today. */
  wide?: { nameScale: number; before: ReactNode; after: ReactNode; opening?: { text: string; besideDate: boolean } };
};

export function Masthead({ paperName, dateLine, pageLine, wide }: MastheadProps): React.JSX.Element {
  const [availableWidth, setAvailableWidth] = useState(0);
  const [nameWidth, setNameWidth] = useState(0);
  const role = nameplateRole(paperName, "large");
  const { fontScale } = useWindowDimensions();
  const minimumScale = smallestName / Math.min(fontScale, typeRoles[role].maxScale ?? fontScale);
  const nameScale = wide?.nameScale ?? 1;
  const cut = availableWidth > 0 && nameWidth * nameScale * minimumScale > availableWidth;
  const opening = wide?.opening;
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
      <View style={wide && styles.nameRow}>
        <Ear>{wide?.before}</Ear>
        <View
          style={wide && styles.name}
          onLayout={(event: LayoutChangeEvent) => setAvailableWidth(event.nativeEvent.layout.width)}
        >
          <Nameplate
            paperName={paperName}
            size="large"
            accessibilityRole="header"
            adjustsFontSizeToFit={!cut}
            minimumFontScale={minimumScale}
            sizeScale={cut ? nameScale * minimumScale : wide?.nameScale}
            numberOfLines={1}
            ellipsizeMode="tail"
          />
        </View>
        <Ear>{wide?.after}</Ear>
      </View>
      <Rule weight="thin" tone="ink" />
      <View style={styles.dateRow}>
        <Type role="dateline">{dateLine}</Type>
        {opening?.besideDate === true ? <Type role="openingLine">{opening.text}</Type> : null}
        {pageLine ? (
          <Type role="dateline" tone="muted">
            {pageLine}
          </Type>
        ) : null}
      </View>
      <Rule />
      {opening?.besideDate === false ? (
        <>
          <Type role="openingLine" style={styles.centred}>
            {opening.text}
          </Type>
          <Rule />
        </>
      ) : null}
    </View>
  );
}

/** A drawing beside the name, which VoiceOver skips. */
function Ear({ children }: { children: ReactNode }): React.JSX.Element | null {
  return children === undefined ? null : (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  masthead: { paddingTop: space.xl, gap: space.s },
  measuring: { position: "absolute", top: 0, left: 0, width: measuringWidth, flexDirection: "row", opacity: 0 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: space.l },
  name: { flex: 1 },
  centred: { textAlign: "center" },
  dateRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: space.l },
});
