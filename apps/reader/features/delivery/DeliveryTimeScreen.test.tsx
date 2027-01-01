import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import type { MorningNotification } from "../notification/MorningNotification";
import { deliveryTimeFrom } from "./DeliveryTime";
import { DeliveryTimeScreen } from "./DeliveryTimeScreen";

jest.mock("../app-shell/Router", () => ({ router: { back: jest.fn() } }));

const phone = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

async function open(notification: MorningNotification | null = null) {
  const store = deliveryTimeFrom({ readSync: () => null, write: async () => undefined }, jest.fn());
  await render(
    <SafeAreaProvider initialMetrics={phone}>
      <DeliveryTimeScreen
        store={store}
        timezone="Europe/London"
        shownDate={() => "2026-12-21"}
        now={Date.UTC(2026, 11, 21, 9, 0)}
        notification={notification}
      />
    </SafeAreaProvider>,
  );
  return store;
}

describe("the Delivery time sheet", () => {
  it("names itself, says what the time does, and shows the reader's time", async () => {
    await open();
    expect(screen.getByRole("header", { name: "Delivery time" })).toBeOnTheScreen();
    expect(screen.getByText("Your paper arrives at this time, wherever your device is.")).toBeOnTheScreen();
    expect(screen.getByRole("adjustable", { name: "Delivery time" }).props.accessibilityValue).toEqual({
      text: "06:30",
    });
    expect(screen.getByText("From tomorrow, your paper arrives at 06:30. Today’s stays as it is.")).toBeOnTheScreen();
  });

  it("keeps a new time at once, from the stepper or a common time", async () => {
    const store = await open();
    await fireEvent(screen.getByRole("adjustable", { name: "Delivery time" }), "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    expect(store.current()).toBe("06:45");
    await fireEvent.press(screen.getByRole("button", { name: "Set 07:30" }));
    expect(store.current()).toBe("07:30");
    expect(screen.getByText("From tomorrow, your paper arrives at 07:30. Today’s stays as it is.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Set 07:30" }).props.accessibilityState).toEqual({ selected: true });
  });

  it("keeps the days the reader ticks, and never none", async () => {
    const store = await open();
    for (const day of ["Tuesday", "Wednesday", "Thursday", "Saturday", "Sunday"]) {
      await fireEvent.press(screen.getByRole("checkbox", { name: day }));
    }
    expect(store.days()).toEqual([1, 5]);
    expect(screen.getByRole("checkbox", { name: "Friday", checked: true })).toBeOnTheScreen();
    expect(screen.getByText("Your next paper arrives on Friday at 06:30.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("checkbox", { name: "Monday" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Friday" }));
    expect(store.days()).toEqual([5]);
  });

  it("offers the morning notification under the time, and nothing where there is none", async () => {
    const done = async (): Promise<void> => undefined;
    await open({
      current: () => "off",
      subscribe: () => () => undefined,
      turn: done,
      editionSettled: done,
      refresh: done,
      downloaded: done,
      clearDelivered: done,
    });
    expect(screen.getByRole("switch", { name: "Tell me when it arrives" })).toBeOnTheScreen();
    await screen.unmount();
    await open(null);
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("closes with Done, or the escape gesture", async () => {
    await open();
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    await fireEvent(screen.getByTestId("delivery-time"), "accessibilityEscape");
    expect(router.back).toHaveBeenCalledTimes(2);
  });
});
