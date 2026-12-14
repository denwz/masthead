import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { StoryRow } from "./StoryRow";

function cellsOf(rowTestId: string): number {
  return screen.getByTestId(rowTestId).parent?.parent?.children.length ?? 0;
}

describe("StoryRow", () => {
  it("sets two stories side by side in equal columns", async () => {
    await render(
      <StoryRow columns={2}>
        <View testID="first" />
        <View testID="second" />
      </StoryRow>,
    );
    const first = screen.getByTestId("first").parent;
    const second = screen.getByTestId("second").parent;

    expect(StyleSheet.flatten(first?.props.style).flex).toBe(1);
    expect(StyleSheet.flatten(second?.props.style).flex).toBe(1);
    expect(StyleSheet.flatten(first?.parent?.props.style).flexDirection).toBe("row");
  });

  it("keeps a lone story to its column width in a two-column row", async () => {
    await render(
      <StoryRow columns={2}>
        <View testID="only" />
      </StoryRow>,
    );
    expect(cellsOf("only")).toBe(2);
  });

  it("gives a one-column row its story at full width", async () => {
    await render(
      <StoryRow columns={1}>
        <View testID="only" />
      </StoryRow>,
    );
    expect(cellsOf("only")).toBe(1);
  });
});
