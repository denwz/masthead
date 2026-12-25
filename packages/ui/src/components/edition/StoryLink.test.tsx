import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { View } from "react-native";

import { Type } from "../Type";
import { StoryLink } from "./StoryLink";

describe("StoryLink", () => {
  it("is one link that reads the headline and the source", async () => {
    await render(
      <StoryLink headline="Ferries return" source="Northgate Review" onPress={jest.fn()}>
        <Type role="headline">Ferries return</Type>
      </StoryLink>,
    );
    const link = screen.getByRole("link", { name: "Ferries return. Northgate Review" });

    expect(link.props.accessible).toBe(true);
  });

  it("opens the story when tapped", async () => {
    const onPress = jest.fn();
    await render(
      <StoryLink headline="Ferries return" source="Northgate Review" onPress={onPress}>
        <Type role="headline">Ferries return</Type>
      </StoryLink>,
    );
    await fireEvent.press(screen.getByRole("link"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("looks the same under a finger, which may only be scrolling", async () => {
    await render(
      <StoryLink headline="Ferries return" source="Northgate Review" onPress={jest.fn()}>
        <Type role="headline">Ferries return</Type>
      </StoryLink>,
    );
    const untouched = screen.toJSON();
    await fireEvent(screen.getByRole("link"), "responderGrant", {
      persist: jest.fn(),
      nativeEvent: { timestamp: 1234.5, pageX: 0, pageY: 0 },
    });

    expect(screen.toJSON()).toEqual(untouched);
  });

  it("passes the touch's time on press-in, so the app can prepare the story", async () => {
    const onPressIn = jest.fn();
    await render(
      <StoryLink headline="Ferries return" source="Northgate Review" onPressIn={onPressIn}>
        <Type role="headline">Ferries return</Type>
      </StoryLink>,
    );
    await fireEvent(screen.getByRole("link"), "pressIn", { nativeEvent: { timestamp: 1234.5 } });
    expect(onPressIn).toHaveBeenCalledWith(1234.5);
  });

  it("lets the app wrap the story in its own link", async () => {
    await render(
      <StoryLink
        headline="Ferries return"
        source="Northgate Review"
        wrapLink={(pressable) => <View testID="router-link">{pressable}</View>}
      >
        <Type role="headline">Ferries return</Type>
      </StoryLink>,
    );
    expect(within(screen.getByTestId("router-link")).getByRole("link")).toBeOnTheScreen();
  });
});
