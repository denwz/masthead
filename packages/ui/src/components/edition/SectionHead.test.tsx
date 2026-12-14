import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { nightEdition } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { SectionHead } from "./SectionHead";

describe("SectionHead", () => {
  it("sets the Section's name as a header in the Section title role", async () => {
    await render(<SectionHead name="Technology" pageLine="Page 4 of 6" />);
    const name = screen.getByRole("header", { name: "Technology" });
    expect(StyleSheet.flatten(name.props.style)).toMatchObject(resolveTypeRole("sectionTitle").style);
  });

  it("shows its page line", async () => {
    await render(<SectionHead name="Technology" pageLine="Page 4 of 6" />);
    expect(screen.getByText("Page 4 of 6")).toBeOnTheScreen();
  });

  it("uses the night ink in the night edition", async () => {
    printNightEdition();
    await render(<SectionHead name="Technology" pageLine="Page 4 of 6" />);

    expect(StyleSheet.flatten(screen.getByText("Technology").props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText("Page 4 of 6").props.style).color).toBe(nightEdition.muted);
  });
});
