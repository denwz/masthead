import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { nightEdition } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { Colophon } from "./Colophon";

const props = {
  paperName: "The Masthead Daily",
  line: "That's the paper for Monday, 14 December.",
  nextLine: "Next edition 06:30.",
};

describe("Colophon", () => {
  it("ends the Edition with the Paper's name small, its closing line and the next edition", async () => {
    await render(<Colophon {...props} detail="22 stories from 14 of your sources, in 6 pages." />);

    expect(screen.getByText(props.paperName).parent?.parent?.props.accessibilityRole).toBe("summary");
    expect(StyleSheet.flatten(screen.getByText(props.paperName).props.style)).toMatchObject(
      resolveTypeRole("mastheadSmall").style,
    );
    expect(screen.getByText(props.line)).toBeOnTheScreen();
    expect(screen.getByText(props.nextLine)).toBeOnTheScreen();
    expect(screen.getByText("22 stories from 14 of your sources, in 6 pages.")).toBeOnTheScreen();
  });

  it("leaves the detail out on a quiet day", async () => {
    await render(<Colophon {...props} />);
    expect(screen.queryByText(/stories from/)).toBeNull();
  });

  it("uses the night ink in the night edition", async () => {
    printNightEdition();
    await render(<Colophon {...props} detail="22 stories" />);

    expect(StyleSheet.flatten(screen.getByText(props.paperName).props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText(props.line).props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText("22 stories").props.style).color).toBe(nightEdition.muted);
  });
});
