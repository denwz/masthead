import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Type } from "./Type";
import { LinkPressable } from "./UnderPointer";

function isUnderlined(text: string): boolean {
  return StyleSheet.flatten(screen.getByText(text).props.style).textDecorationLine === "underline";
}

describe("LinkPressable", () => {
  it.each([
    ["headline", [true, false]],
    ["all", [true, true]],
  ] as const)("underlines the words under a pointer: %s", async (underlines, expected) => {
    await render(
      <LinkPressable underlines={underlines} accessibilityRole="link">
        <Type role="headlineColumn">Night buses return</Type>
        <Type role="summary">They run until two.</Type>
      </LinkPressable>,
    );
    const words = ["Night buses return", "They run until two."];
    expect(words.map(isUnderlined)).toEqual([false, false]);
    await fireEvent(screen.getByRole("link"), "hoverIn");
    expect(words.map(isUnderlined)).toEqual(expected);
    await fireEvent(screen.getByRole("link"), "hoverOut");
    expect(words.map(isUnderlined)).toEqual([false, false]);
  });
});
