// Imported file by file, which lint enforces. The package's index brings its push code too, which takes the
// bundle past 3 MiB (ADR 0002, condition 5), and a handler that shows notifications over an open app, with a
// sound. Without a handler iOS shows none while the app is open (spec 011, item 8).
import { cancelAllScheduledNotificationsAsync } from "expo-notifications/build/cancelAllScheduledNotificationsAsync";
import { dismissAllNotificationsAsync } from "expo-notifications/build/dismissAllNotificationsAsync";
import { dismissNotificationAsync } from "expo-notifications/build/dismissNotificationAsync";
import { getAllScheduledNotificationsAsync } from "expo-notifications/build/getAllScheduledNotificationsAsync";
import { getPresentedNotificationsAsync } from "expo-notifications/build/getPresentedNotificationsAsync";
import { getPermissionsAsync, requestPermissionsAsync } from "expo-notifications/build/NotificationPermissions";
import type { NotificationPermissionsStatus } from "expo-notifications/build/NotificationPermissions.types";
import { SchedulableTriggerInputTypes } from "expo-notifications/build/Notifications.types";
import { addNotificationResponseReceivedListener } from "expo-notifications/build/NotificationsEmitter";
import { scheduleNotificationAsync } from "expo-notifications/build/scheduleNotificationAsync";

import { notificationLine } from "./NotificationWords";
import type { NotificationPermission, PhoneNotifications } from "./PhoneNotifications";

export type { NotificationPermission, PhoneNotifications } from "./PhoneNotifications";

function permissionFrom(status: NotificationPermissionsStatus): NotificationPermission {
  if (status.granted) {
    return "allowed";
  }
  return status.status === "denied" ? "refused" : "notAsked";
}

/** One for each date, whatever set it. */
const identifierPrefix = "arrival-";

export const phoneNotifications: PhoneNotifications | null = {
  permission: async () => permissionFrom(await getPermissionsAsync()),
  askPermission: async () =>
    permissionFrom(await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } })),
  schedule: async (arrival) => {
    const [year, month, day, hour, minute] = arrival.split(/[-T:]/).map(Number);
    await scheduleNotificationAsync({
      identifier: `${identifierPrefix}${arrival.slice(0, 10)}`,
      // Without a title iOS prints the app's name; without `sound: false` the package adds one.
      content: { body: notificationLine, sound: false },
      // No timezone: the date and time are for the clock wherever the phone is (Travel criterion).
      trigger: { type: SchedulableTriggerInputTypes.CALENDAR, year, month, day, hour, minute, repeats: false },
    });
  },
  scheduledDates: async () =>
    (await getAllScheduledNotificationsAsync()).map(({ identifier }) => identifier.slice(identifierPrefix.length)),
  cancelScheduled: cancelAllScheduledNotificationsAsync,
  clearDelivered: dismissAllNotificationsAsync,
  clearOlder: async () => {
    const delivered = (await getPresentedNotificationsAsync()).map(({ request }) => request.identifier).sort();
    await Promise.all(delivered.slice(0, -1).map((identifier) => dismissNotificationAsync(identifier)));
  },
  onTap: (listener) => {
    const subscription = addNotificationResponseReceivedListener(listener);
    return () => subscription.remove();
  },
};
