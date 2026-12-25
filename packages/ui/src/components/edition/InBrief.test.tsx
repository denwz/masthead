import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { InBrief } from "./InBrief";

const columns = [[<Text key="1">First</Text>, <Text key="2">Second</Text>], [<Text key="3">Third</Text>]];

describe("InBrief", () => {
  it("heads its headlines with its label in the accent", async () => {
    await render(<InBrief label="In brief" columns={columns} />);
    const label = screen.getByRole("header", { name: "In brief" });
    expect(StyleSheet.flatten(label.props.style).color).toBe(dayEdition.accent);
  });

  it("sets them in equal columns, each read from its top", async () => {
    await render(<InBrief label="In brief" columns={columns} />);
    expect(screen.getAllByText(/First|Second|Third/).map((text) => text.props.children)).toEqual([
      "First",
      "Second",
      "Third",
    ]);
    const first = screen.getByText("First").parent;
    const third = screen.getByText("Third").parent;
    expect(first).toBe(screen.getByText("Second").parent);
    expect(first).not.toBe(third);
    expect([first, third].map((column) => column?.props.collapsable)).toEqual([false, false]);
    expect([first, third].map((column) => StyleSheet.flatten(column?.props.style).flex)).toEqual([1, 1]);
  });

  it("uses the night accent in the night edition", async () => {
    printNightEdition();
    await render(<InBrief label="In brief" columns={columns} />);
    expect(StyleSheet.flatten(screen.getByText("In brief").props.style).color).toBe(nightEdition.accent);
  });
});
