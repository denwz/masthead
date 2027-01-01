import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type SectionHeadProps = {
  name: string;
  pageLine: string;
};

/** Opens a Section. The page stands above the name, because a long name needs the whole line. */
export function SectionHead({ name, pageLine }: SectionHeadProps): React.JSX.Element {
  return (
    <View style={styles.head}>
      <Rule weight="double" tone="ink" />
      <Type role="credit" tone="muted">
        {pageLine}
      </Type>
      <Type role="sectionName" accessibilityRole="header">
        {name}
      </Type>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { marginTop: space.xxl, gap: space.s },
});
