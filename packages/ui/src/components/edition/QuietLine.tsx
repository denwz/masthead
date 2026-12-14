import { StyleSheet } from "react-native";

import { space } from "../../tokens/Layout";
import { Type } from "../Type";

export type QuietLineProps = {
  text: string;
};

/** Why a Section has no stories today, in the paper's voice (spec 004, decision 6). */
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
