import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import type { MorningNotification, SwitchState } from "./MorningNotification";
import { NotificationSwitch } from "./NotificationSwitch";

/** A notification in one state, which a test can change. */
function inState(first: SwitchState) {
  let state = first;
  const listeners = new Set<() => void>();
  const done = async (): Promise<void> => undefined;
  const turn = jest.fn(async (_on: boolean) => undefined);
  const notification: MorningNotification = {
    current: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    turn,
    editionSettled: done,
    refresh: done,
    downloaded: done,
    clearDelivered: done,
  };
  const become = (next: SwitchState): void => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  return { notification, turn, become };
}

const quiet = "One quiet line a day. No sound, no badge.";
const refused = "Notifications are off for Slowpaper in Settings.";
const failed = "The notification could not be set.";

describe("the notification switch", () => {
  it("says how quiet it is, off and on, and turns the other way", async () => {
    const { notification, turn, become } = inState("off");
    await render(<NotificationSwitch notification={notification} />);
    expect(screen.getByRole("switch", { name: "Tell me when it arrives" })).not.toBeChecked();
    expect(screen.getByText(quiet)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("switch"));
    expect(turn).toHaveBeenLastCalledWith(true);

    await act(() => become("on"));
    expect(screen.getByRole("switch")).toBeChecked();
    expect(screen.getByText(quiet)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("switch"));
    expect(turn).toHaveBeenLastCalledWith(false);
  });

  it("shows off with the way to Settings when notifications are refused", async () => {
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    await render(<NotificationSwitch notification={inState("refused").notification} />);
    expect(screen.getByRole("switch")).not.toBeChecked();
    expect(screen.getByText(refused)).toBeOnTheScreen();
    expect(screen.queryByText(quiet)).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "Open Settings" }));
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it("shows off and says so when the notification could not be set", async () => {
    await render(<NotificationSwitch notification={inState("failed").notification} />);
    expect(screen.getByRole("switch")).not.toBeChecked();
    expect(screen.getByText(failed)).toBeOnTheScreen();
    expect(screen.queryByText(quiet)).toBeNull();
  });
});
