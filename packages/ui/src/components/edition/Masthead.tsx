import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { FittedNameplate } from "../FittedNameplate";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type MastheadProps = {
  paperName: string;
  dateLine: string;
  pageLine?: string;
  /** On a wide page: how many times larger the name is, and what the paper holds today. */
  wide?: { nameScale: number; opening?: { text: string; besideDate: boolean } };
};

export function Masthead({ paperName, dateLine, pageLine, wide }: MastheadProps): React.JSX.Element {
  const opening = wide?.opening;
  return (
    <View style={styles.masthead}>
      <FittedNameplate paperName={paperName} largest={wide?.nameScale} />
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
      <Rule weight="double" tone="ink" />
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

const styles = StyleSheet.create({
  masthead: { paddingTop: space.s, gap: space.s },
  centred: { textAlign: "center" },
  dateRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: space.l },
});
