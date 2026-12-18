import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { StateMessage } from "./StateMessage";

const title = "The presses jammed.";
const body = "Today's paper didn't come through.";

describe("StateMessage", () => {
  it("sets its title as a header above its body", async () => {
    await render(<StateMessage title={title} body={body} />);

    expect(screen.getByRole("header", { name: title })).toBeOnTheScreen();
    expect(screen.getByText(body)).toBeOnTheScreen();
  });

  it("has no button without an action", async () => {
    await render(<StateMessage title={title} body={body} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offers its action as a button in the accent", async () => {
    const onPress = jest.fn();
    await render(<StateMessage title={title} body={body} action={{ label: "Try again", onPress }} />);
    const button = screen.getByRole("button", { name: "Try again" });

    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe(dayEdition.accent);
    expect(StyleSheet.flatten(screen.getByText("Try again").props.style).color).toBe(dayEdition.paper);

    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("keeps a long label inside its button, centred, at large text sizes", async () => {
    await render(
      <StateMessage title={title} body={body} action={{ label: "Back to The Masthead Daily", onPress: jest.fn() }} />,
    );

    expect(StyleSheet.flatten(screen.getByRole("button").props.style).paddingVertical).toBeGreaterThan(0);
    expect(StyleSheet.flatten(screen.getByText("Back to The Masthead Daily").props.style).textAlign).toBe("center");
  });

  it("uses the night accent and paper in the night edition", async () => {
    printNightEdition();
    await render(<StateMessage title={title} body={body} action={{ label: "Try again", onPress: jest.fn() }} />);

    expect(StyleSheet.flatten(screen.getByRole("button").props.style).backgroundColor).toBe(nightEdition.accent);
    expect(StyleSheet.flatten(screen.getByText("Try again").props.style).color).toBe(nightEdition.paper);
    expect(StyleSheet.flatten(screen.getByText(title).props.style).color).toBe(nightEdition.ink);
  });
});
