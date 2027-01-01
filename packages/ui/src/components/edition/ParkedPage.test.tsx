import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { nightEdition } from "../../tokens/Palette";
import { ParkedPage } from "./ParkedPage";

const keep = {
  label: "Keep for the next paper",
  accessibilityLabel: "Keep for the next paper: Tides",
  onPress: jest.fn(),
};

describe("ParkedPage", () => {
  it("is a link to the page, and a button of its own to keep it", async () => {
    const onPress = jest.fn();
    await render(<ParkedPage headline="Tides" line="nos.nl. Parked on Monday." onPress={onPress} keep={keep} />);
    await fireEvent.press(screen.getByRole("link", { name: "Tides. nos.nl. Parked on Monday." }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(keep.onPress).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Keep for the next paper: Tides" }));
    expect(keep.onPress).toHaveBeenCalledTimes(1);
  });

  it("prints the publisher's line about the page, and reads it out before the site", async () => {
    await render(<ParkedPage headline="Tides" summary="Why they turn." line="nos.nl." keep={keep} />);
    expect(screen.getByText("Why they turn.")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Tides. Why they turn. nos.nl." })).toBeOnTheScreen();
  });

  it("says under it what went wrong, in the night edition's ink too", async () => {
    printNightEdition();
    await render(<ParkedPage headline="Tides" line="nos.nl." keep={keep} notice="That page needs a connection." />);
    const notice = screen.getByText("That page needs a connection.");
    expect(StyleSheet.flatten(notice.props.style).color).toBe(nightEdition.ink);
  });
});
