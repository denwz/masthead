import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { InBrief } from "./InBrief";

describe("InBrief", () => {
  it("heads its headlines with its label in the accent", async () => {
    await render(
      <InBrief label="In brief">
        <Text>First</Text>
      </InBrief>,
    );
    const label = screen.getByRole("header", { name: "In brief" });
    expect(StyleSheet.flatten(label.props.style).color).toBe(dayEdition.accent);
  });

  it("uses the night accent in the night edition", async () => {
    printNightEdition();
    await render(
      <InBrief label="In brief">
        <Text>First</Text>
      </InBrief>,
    );
    expect(StyleSheet.flatten(screen.getByText("In brief").props.style).color).toBe(nightEdition.accent);
  });
});
