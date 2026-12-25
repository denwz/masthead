import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { router } from "../app-shell/Router";
import { closePublisherPage } from "../article/PublisherPage";
import { deliveryTime } from "../delivery/DeliveryTime";
import { onOpenTodaysEdition } from "../edition/TodaysEdition";
import { morningNotification } from "./MorningNotification";
import { phoneNotifications } from "./PhoneNotifications";
import { useMorningNotification } from "./useMorningNotification";

jest.mock("../delivery/DeliveryTimeFile", () => ({
  deliveryTimeFile: { readSync: () => null, write: async () => undefined },
}));
jest.mock("../own/OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));
jest.mock("../article/PublisherPage", () => ({ closePublisherPage: jest.fn(async () => undefined) }));
jest.mock("../app-shell/Router", () => ({ router: { dismissTo: jest.fn() } }));
jest.mock("./MorningNotification", () => ({
  morningNotification: { refresh: jest.fn(), clearDelivered: jest.fn() },
}));
jest.mock("./PhoneNotifications", () => ({ phoneNotifications: { onTap: jest.fn(() => () => undefined) } }));

let changeAppState: (state: AppStateStatus) => void = () => undefined;

function startIn(state: AppStateStatus): void {
  AppState.currentState = state;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    changeAppState = listener as (state: AppStateStatus) => void;
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
  });
}

describe("useMorningNotification", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("clears Notification Center and sets the week again each time the reader opens the app", async () => {
    startIn("active");
    await renderHook(() => useMorningNotification(true));
    expect(morningNotification?.clearDelivered).toHaveBeenCalledTimes(1);
    expect(morningNotification?.refresh).toHaveBeenCalledTimes(1);
    await act(() => changeAppState("background"));
    expect(morningNotification?.refresh).toHaveBeenCalledTimes(1);
    await act(() => changeAppState("active"));
    expect(morningNotification?.clearDelivered).toHaveBeenCalledTimes(2);
    expect(morningNotification?.refresh).toHaveBeenCalledTimes(2);
  });

  it("leaves them alone when iOS starts the app in the background", async () => {
    startIn("background");
    await renderHook(() => useMorningNotification(true));
    expect(morningNotification?.clearDelivered).not.toHaveBeenCalled();
  });

  it("sets the week again when the delivery time changes", async () => {
    startIn("background");
    await renderHook(() => useMorningNotification(true));
    await act(() => deliveryTime.choose("18:00"));
    expect(morningNotification?.refresh).toHaveBeenCalledTimes(1);
  });

  it("returns to the Edition on a tap, and asks for today's, once there are screens to go to", async () => {
    startIn("active");
    const { rerender } = await renderHook(({ isReady }: { isReady: boolean }) => useMorningNotification(isReady), {
      initialProps: { isReady: false },
    });
    expect(phoneNotifications?.onTap).not.toHaveBeenCalled();
    await rerender({ isReady: true });
    const opened = jest.fn();
    const stop = onOpenTodaysEdition(opened);
    const tap = jest.mocked(phoneNotifications as NonNullable<typeof phoneNotifications>).onTap.mock.calls[0]?.[0];
    tap?.();
    expect(closePublisherPage).toHaveBeenCalledTimes(1);
    expect(router.dismissTo).toHaveBeenCalledWith("/");
    expect(opened).toHaveBeenCalledTimes(1);
    stop();
  });
});
