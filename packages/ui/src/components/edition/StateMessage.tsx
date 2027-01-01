import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { PrimaryButton } from "../PrimaryButton";
import { Type } from "../Type";

export type StateMessageAction = {
  label: string;
  onPress: () => void;
};

export type StateMessageProps = {
  title: string;
  body: string;
  action?: StateMessageAction;
};

/** The whole page when there is no Edition to print: a quiet day, an error, or offline without a saved one. */
export function StateMessage({ title, body, action }: StateMessageProps): React.JSX.Element {
  return (
    <View style={styles.message}>
      <Type role="sectionTitle" accessibilityRole="header" style={styles.centred}>
        {title}
      </Type>
      <Type role="standfirst" style={styles.centred}>
        {body}
      </Type>
      {action ? (
        <View style={styles.action}>
          <PrimaryButton label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  message: { alignItems: "center", gap: space.m, paddingTop: space.xxl * 2, paddingHorizontal: space.m },
  centred: { textAlign: "center" },
  action: { marginTop: space.l },
});
