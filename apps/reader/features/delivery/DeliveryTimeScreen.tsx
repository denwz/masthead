import type { DeliveryClock } from "@slowpaper/core";
import { DeliveryTimeView, space, TextLink, Type, usePalette, WordTicks } from "@slowpaper/ui";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { shownDeliveredDate } from "../edition/CurrentEdition";
import { doneLabel } from "../edit/EditWords";
import { type MorningNotification, morningNotification } from "../notification/MorningNotification";
import { NotificationSwitch } from "../notification/NotificationSwitch";
import {
  type DeliveryTime,
  deliveryTime,
  phoneTimezone,
  readerClock,
  useDeliveryDays,
  useDeliveryTime,
  weekdays,
} from "./DeliveryTime";
import {
  deliveryDayOptions,
  deliveryDaysTitle,
  deliveryTimeLabel,
  deliveryTimeNote,
  deliveryTimeShortcuts,
  deliveryTimeTitle,
  footLine,
  shortcutLabel,
} from "./DeliveryWords";

function done(): void {
  router.back();
}

/**
 * The Delivery time sheet (docs/specs/010-your-morning.md, decisions 5 to 8), opened from the end of the
 * Edition. Every change is kept at once; Done closes it. It works offline: it only changes what the phone
 * asks for next.
 */
export function DeliveryTimeScreen({
  store = deliveryTime,
  timezone = phoneTimezone(),
  shownDate = shownDeliveredDate,
  now: givenNow,
  notification = morningNotification,
}: {
  store?: DeliveryTime;
  timezone?: string;
  /** The date of the last delivery the Edition on screen is for, which the change leaves as it is. */
  shownDate?: (clock: DeliveryClock) => string | null;
  /** When the sheet opened; tests pass their own. */
  now?: number;
  /** The morning notification, or null where there is none (spec 011); tests pass their own. */
  notification?: MorningNotification | null;
}): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const time = useDeliveryTime(store);
  const days = useDeliveryDays(store);
  const clock = readerClock(time, days, timezone);
  const [now] = useState(() => givenNow ?? Date.now());
  // A form sheet collapses a flex View at its root, so the scroll view is the root.
  return (
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
      onAccessibilityEscape={done}
      testID="delivery-time"
    >
      <TextLink label={doneLabel} onPress={done} role="button" />
      <Type role="sectionTitle" accessibilityRole="header">
        {deliveryTimeTitle}
      </Type>
      <Type role="summary" tone="muted" style={styles.note}>
        {deliveryTimeNote}
      </Type>
      <DeliveryTimeView
        time={time}
        label={deliveryTimeLabel}
        onStep={store.step}
        shortcuts={deliveryTimeShortcuts.map((shortcut) => ({ time: shortcut, current: shortcut === time }))}
        shortcutLabel={shortcutLabel}
        onChoose={store.choose}
        footLine={footLine(clock, shownDate(clock), now)}
      />
      <View style={styles.days}>
        <Type role="headlineBrief" accessibilityRole="header">
          {deliveryDaysTitle}
        </Type>
        <WordTicks
          options={deliveryDayOptions}
          ticked={days.map(String)}
          onChange={(ticked) => store.chooseDays(weekdays.filter((day) => ticked.includes(String(day))))}
        />
      </View>
      {notification === null ? null : <NotificationSwitch notification={notification} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.l, paddingTop: space.m },
  days: { marginVertical: space.l, gap: space.s },
  note: { marginTop: space.xs, marginBottom: space.l },
});
