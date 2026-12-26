import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type OpeningLineProps = {
  text: string;
};

/** What the paper holds today, under the masthead and above the first story (docs/specs/016-a-warmer-paper.md, item 10). */
export function OpeningLine({ text }: OpeningLineProps): React.JSX.Element {
  return (
    <View>
      <Type role="standfirst" style={styles.text}>
        {text}
      </Type>
      <Rule />
    </View>
  );
}

const styles = StyleSheet.create({
  text: { textAlign: "center", paddingVertical: space.m },
});
