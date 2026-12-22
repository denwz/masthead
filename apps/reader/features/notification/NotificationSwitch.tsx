import { Rule, space, TextLink, Type, WordSwitch } from "@slowpaper/ui";
import { Linking, StyleSheet, View } from "react-native";

import { type MorningNotification, type SwitchState, useSwitchState } from "./MorningNotification";
import { failedLine, openSettingsLabel, quietLine, refusedLine, switchLabel, switchWords } from "./NotificationWords";

function openSettings(): void {
  Linking.openSettings().catch((cause: unknown) => {
    console.error("The Settings app could not be opened", cause);
  });
}

/** What stands under the switch: how quiet it is, or why it is off (decision 6). */
function LineUnder({ state }: { state: SwitchState }): React.JSX.Element {
  switch (state) {
    case "refused":
      return (
        <View>
          <Type role="summary">{refusedLine}</Type>
          <TextLink label={openSettingsLabel} onPress={openSettings} />
        </View>
      );
    case "failed":
      return <Type role="summary">{failedLine}</Type>;
    case "off":
    case "on":
      return (
        <Type role="summary" tone="muted">
          {quietLine}
        </Type>
      );
  }
}

/** The switch for the morning notification, under the delivery time (docs/specs/011-morning-notification.md, item 1). */
export function NotificationSwitch({ notification }: { notification: MorningNotification }): React.JSX.Element {
  const state = useSwitchState(notification);
  return (
    <View style={styles.block}>
      <Rule />
      <View style={styles.words}>
        <WordSwitch
          label={switchLabel}
          on={state === "on"}
          onWord={switchWords.on}
          offWord={switchWords.off}
          onChange={notification.turn}
        />
        <LineUnder state={state} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: space.l },
  words: { paddingTop: space.m },
});
