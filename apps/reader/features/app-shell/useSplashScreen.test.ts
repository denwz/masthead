import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { dayEdition, nightEdition } from "@slowpaper/ui";
import { renderHook } from "@testing-library/react-native";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";

import { useSplashScreen } from "./useSplashScreen";

jest.mock("expo-splash-screen", () => ({ hideAsync: jest.fn(async () => undefined) }));
jest.mock("expo-system-ui", () => ({ setBackgroundColorAsync: jest.fn(async () => undefined) }));

const paint = jest.mocked(SystemUI.setBackgroundColorAsync);
const hide = jest.mocked(SplashScreen.hideAsync);

describe("useSplashScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("keeps the splash screen up until the app is ready", async () => {
    await renderHook(() => useSplashScreen(false, dayEdition.paper));
    expect(hide).not.toHaveBeenCalled();
  });

  it("hides the splash screen only once the root view is painted", async () => {
    let finishPainting = (): void => undefined;
    paint.mockReturnValueOnce(new Promise((resolve) => (finishPainting = resolve)));
    await renderHook(() => useSplashScreen(true, dayEdition.paper));
    expect(paint).toHaveBeenCalledWith(dayEdition.paper);
    expect(hide).not.toHaveBeenCalled();

    finishPainting();
    await Promise.resolve();
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it("repaints the root view when the phone changes between light and dark", async () => {
    const { rerender } = await renderHook(({ paper }: { paper: string }) => useSplashScreen(true, paper), {
      initialProps: { paper: dayEdition.paper },
    });
    await rerender({ paper: nightEdition.paper });
    expect(paint.mock.calls).toEqual([[dayEdition.paper], [nightEdition.paper]]);
  });

  it("still hides the splash screen when the root view cannot be painted", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    paint.mockRejectedValueOnce(new Error("no window"));
    await renderHook(() => useSplashScreen(true, dayEdition.paper));
    expect(logged).toHaveBeenCalledWith("Could not paint the root view", expect.any(Error));
    expect(hide).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });
});
