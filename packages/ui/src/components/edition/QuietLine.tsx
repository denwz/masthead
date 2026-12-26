import { StyleSheet } from "react-native";

import { space } from "../../tokens/Layout";
import { Type } from "../Type";

export type QuietLineProps = {
  text: string;
};

/** Which Sections got nothing today, in the paper's voice, above the end (docs/specs/016-a-warmer-paper.md, item 2). */
export function QuietLine({ text }: QuietLineProps): React.JSX.Element {
  return (
    <Type role="standfirst" tone="muted" style={styles.line}>
      {text}
    </Type>
  );
}

const styles = StyleSheet.create({
  line: { paddingVertical: space.l },
});
