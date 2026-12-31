import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import * as ReactNative from "react-native";

import { DayAhead } from "./DayAhead";

const entries = [
  { time: "All day", title: "Ada’s birthday" },
  { time: "09:30", title: "Dentist" },
];
const empty = "Nothing in your calendar today.";

describe("DayAhead", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("reads each appointment out as one line, in order, under a header", async () => {
    await render(<DayAhead heading="Your day" entries={entries} empty={empty} />);
    expect(screen.getByRole("header", { name: "Your day" })).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/, /).map((entry) => entry.props.accessibilityLabel)).toEqual([
      "All day, Ada’s birthday",
      "09:30, Dentist",
    ]);
    expect(screen.queryByText(empty)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says so when there is nothing", async () => {
    await render(<DayAhead heading="Your day" entries={[]} empty={empty} />);
    expect(screen.getByText(empty)).toBeOnTheScreen();
  });

  it("shows the rest on a tap", async () => {
    const onPress = jest.fn();
    await render(
      <DayAhead heading="Your day" entries={entries} empty={empty} more={{ label: "and 5 more", onPress }} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "and 5 more" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("puts the title under its time and lets it run on at the largest text", async () => {
    jest
      .spyOn(ReactNative, "useWindowDimensions")
      .mockReturnValue({ width: 402, height: 874, scale: 3, fontScale: 3.1 });
    await render(<DayAhead heading="Your day" entries={entries} empty={empty} />);
    expect(screen.getByText("Dentist").props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(screen.getByLabelText("09:30, Dentist").props.style)?.flexDirection).toBeUndefined();
  });
});
