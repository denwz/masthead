import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { nightEdition } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { SectionHead } from "./SectionHead";

describe("SectionHead", () => {
  it("sets the Section's name as a header large, in its own role", async () => {
    await render(<SectionHead name="Technology" pageLine="Page 4 of 6" drawing={null} />);
    const name = screen.getByRole("header", { name: "Technology" });
    expect(StyleSheet.flatten(name.props.style)).toMatchObject(resolveTypeRole("sectionName").style);
  });

  it("shows its page line above the name, which then has the whole width", async () => {
    await render(<SectionHead name="Science and technology" pageLine="Page 4 of 6" drawing={null} />);
    expect(screen.getAllByText(/./).map((text) => text.props.children)).toEqual([
      "Page 4 of 6",
      "Science and technology",
    ]);
  });

  it("uses the night ink in the night edition", async () => {
    printNightEdition();
    await render(<SectionHead name="Technology" pageLine="Page 4 of 6" drawing={null} />);

    expect(StyleSheet.flatten(screen.getByText("Technology").props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText("Page 4 of 6").props.style).color).toBe(nightEdition.muted);
  });
});
