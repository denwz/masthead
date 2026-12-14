import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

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
});
