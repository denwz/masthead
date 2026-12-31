import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { typeRoles } from "../../tokens/TypeRoles";
import { DeliveryTimeView, type DeliveryTimeViewProps } from "./DeliveryTimeView";

function props(overrides: Partial<DeliveryTimeViewProps> = {}): DeliveryTimeViewProps {
  return {
    time: "06:30",
    label: "Delivery time",
    onStep: () => undefined,
    shortcuts: ["05:30", "06:30", "07:30"].map((time) => ({ time, current: time === "06:30" })),
    shortcutLabel: (time) => `Set ${time}`,
    onChoose: () => undefined,
    footLine: "Your paper arrives at 06:30.",
    ...overrides,
  };
}

describe("DeliveryTimeView", () => {
  it("is one adjustable element for VoiceOver that reads the time and steps it a quarter hour", async () => {
    const onStep = jest.fn();
    await render(<DeliveryTimeView {...props({ onStep })} />);

    const control = screen.getByRole("adjustable", { name: "Delivery time" });
    expect(control.props.accessibilityValue).toEqual({ text: "06:30" });
    await fireEvent(control, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    await fireEvent(control, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    expect(onStep.mock.calls).toEqual([[1], [-1]]);
    expect(
      screen.getByTestId("delivery-time-later", { includeHiddenElements: true }).props.accessibilityElementsHidden,
    ).toBe(true);
  });

  it("steps with − and +, and keeps stepping while one is held", async () => {
    jest.useFakeTimers();
    const onStep = jest.fn();
    await render(<DeliveryTimeView {...props({ onStep })} />);

    await fireEvent.press(screen.getByTestId("delivery-time-earlier", { includeHiddenElements: true }));
    expect(onStep).toHaveBeenLastCalledWith(-1);
    await fireEvent(screen.getByTestId("delivery-time-later", { includeHiddenElements: true }), "longPress");
    await act(() => jest.advanceTimersByTime(360));
    await fireEvent(screen.getByTestId("delivery-time-later", { includeHiddenElements: true }), "pressOut");
    await act(() => jest.advanceTimersByTime(360));
    expect(onStep.mock.calls).toEqual([[-1], [1], [1], [1]]);
    jest.useRealTimers();
  });

  it("stops stepping when it goes away while held", async () => {
    jest.useFakeTimers();
    const onStep = jest.fn();
    const { unmount } = await render(<DeliveryTimeView {...props({ onStep })} />);
    await fireEvent(screen.getByTestId("delivery-time-later", { includeHiddenElements: true }), "longPress");
    await fireEvent(screen.getByTestId("delivery-time-later", { includeHiddenElements: true }), "longPress");
    await act(() => jest.advanceTimersByTime(120));
    await unmount();
    jest.advanceTimersByTime(600);
    expect(onStep).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it("sets the time in the lead size, the chosen shortcut in ink and the others muted", async () => {
    const onChoose = jest.fn();
    await render(<DeliveryTimeView {...props({ onChoose })} />);

    expect(StyleSheet.flatten(screen.getAllByText("06:30")[0]?.props.style).fontSize).toBe(typeRoles.headlineLead.size);
    const shortcuts = screen.getAllByRole("button");
    expect(shortcuts.map((shortcut) => shortcut.props.accessibilityLabel)).toEqual([
      "Set 05:30",
      "Set 06:30",
      "Set 07:30",
    ]);
    expect(shortcuts[1]?.props.accessibilityState).toEqual({ selected: true });
    expect(StyleSheet.flatten(screen.getAllByText("06:30")[1]?.props.style).color).toBe(dayEdition.ink);
    expect(StyleSheet.flatten(screen.getByText("05:30").props.style).color).toBe(dayEdition.muted);
    await fireEvent.press(screen.getByRole("button", { name: "Set 07:30" }));
    expect(onChoose).toHaveBeenCalledWith("07:30");
    expect(screen.getByText("Your paper arrives at 06:30.")).toBeOnTheScreen();
  });

  it("prints in the night edition and keeps the time whole at the largest text", async () => {
    printNightEdition();
    setLargestText();
    await render(<DeliveryTimeView {...props()} />);
    expect(StyleSheet.flatten(screen.getByText("05:30").props.style).color).toBe(nightEdition.muted);
    expect(screen.getAllByText("06:30")[0]?.props.numberOfLines).toBeUndefined();
  });
});
