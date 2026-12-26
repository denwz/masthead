import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";
import { WithDrawing } from "./WithDrawing";

export type OpeningLineProps = {
  text: string;
  drawing: ReactNode;
};

/** What the paper holds today, under the masthead and above the first story (docs/specs/016-a-warmer-paper.md, item 10). */
export function OpeningLine({ text, drawing }: OpeningLineProps): React.JSX.Element {
  return (
    <View>
      <View style={styles.line}>
        <WithDrawing drawing={drawing} stackedAlign="flex-start">
          <Type role="standfirst">{text}</Type>
        </WithDrawing>
      </View>
      <Rule />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { paddingVertical: space.m },
});
