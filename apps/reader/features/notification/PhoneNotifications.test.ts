import { describe, expect, it, jest } from "@jest/globals";
import { dismissAllNotificationsAsync } from "expo-notifications/build/dismissAllNotificationsAsync";
import { dismissNotificationAsync } from "expo-notifications/build/dismissNotificationAsync";
import { getAllScheduledNotificationsAsync } from "expo-notifications/build/getAllScheduledNotificationsAsync";
import { getPresentedNotificationsAsync } from "expo-notifications/build/getPresentedNotificationsAsync";
import { getPermissionsAsync, requestPermissionsAsync } from "expo-notifications/build/NotificationPermissions";
import { SchedulableTriggerInputTypes } from "expo-notifications/build/Notifications.types";
import { addNotificationResponseReceivedListener } from "expo-notifications/build/NotificationsEmitter";
import { scheduleNotificationAsync } from "expo-notifications/build/scheduleNotificationAsync";

import { phoneNotifications } from "./PhoneNotifications.ios";

jest.mock("expo-notifications/build/cancelAllScheduledNotificationsAsync", () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(),
}));
jest.mock("expo-notifications/build/dismissAllNotificationsAsync", () => ({ dismissAllNotificationsAsync: jest.fn() }));
jest.mock("expo-notifications/build/dismissNotificationAsync", () => ({ dismissNotificationAsync: jest.fn() }));
jest.mock("expo-notifications/build/getPresentedNotificationsAsync", () => ({
  getPresentedNotificationsAsync: jest.fn(),
}));
jest.mock("expo-notifications/build/getAllScheduledNotificationsAsync", () => ({
  getAllScheduledNotificationsAsync: jest.fn(),
}));
jest.mock("expo-notifications/build/NotificationPermissions", () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));
jest.mock("expo-notifications/build/NotificationsEmitter", () => ({
  addNotificationResponseReceivedListener: jest.fn(),
}));
jest.mock("expo-notifications/build/scheduleNotificationAsync", () => ({ scheduleNotificationAsync: jest.fn() }));

type Status = Awaited<ReturnType<typeof getPermissionsAsync>>;

function status(name: string): Status {
  return {
    status: name,
    granted: name === "granted",
    canAskAgain: name === "undetermined",
    expires: "never",
  } as Status;
}

const phone = phoneNotifications as NonNullable<typeof phoneNotifications>;

describe("the phone's notifications", () => {
  it("say one line under the app's name, silently and without a badge, at that time wherever the phone is", async () => {
    await phone.schedule("2026-12-23T06:05");
    expect(scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: "arrival-2026-12-23",
      content: { body: "Your paper is ready.", sound: false },
      trigger: {
        type: SchedulableTriggerInputTypes.CALENDAR,
        year: 2026,
        month: 12,
        day: 23,
        hour: 6,
        minute: 5,
        repeats: false,
      },
    });
  });

  it("tell which dates are still to come", async () => {
    jest
      .mocked(getAllScheduledNotificationsAsync)
      .mockResolvedValueOnce([{ identifier: "arrival-2026-12-23" }, { identifier: "arrival-2026-12-24" }] as Awaited<
        ReturnType<typeof getAllScheduledNotificationsAsync>
      >);
    expect(await phone.scheduledDates()).toEqual(["2026-12-23", "2026-12-24"]);
  });

  it("ask for alerts, and not for sounds or badges", async () => {
    jest.mocked(requestPermissionsAsync).mockResolvedValueOnce(status("granted"));
    expect(await phone.askPermission()).toBe("allowed");
    expect(requestPermissionsAsync).toHaveBeenCalledWith({
      ios: { allowAlert: true, allowSound: false, allowBadge: false },
    });
  });

  it("tell a refusal from never having asked", async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValueOnce(status("denied"));
    expect(await phone.permission()).toBe("refused");
    jest.mocked(getPermissionsAsync).mockResolvedValueOnce(status("undetermined"));
    expect(await phone.permission()).toBe("notAsked");
  });

  it("clear all but the newest, and nothing when there is one or none", async () => {
    const delivered = (...dates: string[]) =>
      dates.map((date) => ({ request: { identifier: `arrival-${date}` } })) as Awaited<
        ReturnType<typeof getPresentedNotificationsAsync>
      >;
    jest
      .mocked(getPresentedNotificationsAsync)
      .mockResolvedValueOnce(delivered("2026-12-31", "2027-01-01", "2026-12-30"));
    await phone.clearOlder();
    expect(jest.mocked(dismissNotificationAsync).mock.calls.map(([identifier]) => identifier)).toEqual([
      "arrival-2026-12-30",
      "arrival-2026-12-31",
    ]);
    jest.mocked(dismissNotificationAsync).mockClear();
    jest.mocked(getPresentedNotificationsAsync).mockResolvedValueOnce(delivered("2027-01-01"));
    await phone.clearOlder();
    jest.mocked(getPresentedNotificationsAsync).mockResolvedValueOnce([]);
    await phone.clearOlder();
    expect(dismissNotificationAsync).not.toHaveBeenCalled();
  });

  it("clear Notification Center, and stop telling of taps when asked", async () => {
    await phone.clearDelivered();
    expect(dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
    const remove = jest.fn();
    jest.mocked(addNotificationResponseReceivedListener).mockReturnValueOnce({ remove });
    const listener = jest.fn();
    phone.onTap(listener)();
    expect(addNotificationResponseReceivedListener).toHaveBeenCalledWith(listener);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
