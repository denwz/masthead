import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { DailyCorner } from "./DailyCorner";
import { OpeningLine } from "./OpeningLine";

const opening = "Good morning. Forty stories today, about seven minutes to look through.";
const corner = {
  label: "The day in small",
  facts: [
    { text: "The moon is one day past full.", drawing: null },
    { text: "Day 359 of the year. Six to go.", drawing: null },
  ],
};

describe("OpeningLine", () => {
  it("prints its line in the standfirst face, whole", async () => {
    await render(<OpeningLine text={opening} drawing={null} />);
    const line = screen.getByText(opening);
    expect(StyleSheet.flatten(line.props.style)).toMatchObject(resolveTypeRole("standfirst").style);
    expect(line.props.numberOfLines).toBeUndefined();
  });

  it("uses the night ink in the night edition", async () => {
    printNightEdition();
    await render(<OpeningLine text={opening} drawing={null} />);
    expect(StyleSheet.flatten(screen.getByText(opening).props.style).color).toBe(nightEdition.ink);
  });
});

describe("DailyCorner", () => {
  it("prints its lines under a header in the accent", async () => {
    await render(<DailyCorner {...corner} />);
    const label = screen.getByRole("header", { name: corner.label });
    expect(StyleSheet.flatten(label.props.style).color).toBe(dayEdition.accent);
    expect(screen.getAllByText(/moon|year/).map((line) => line.props.children)).toEqual(
      corner.facts.map((fact) => fact.text),
    );
  });

  it("uses the night palette in the night edition", async () => {
    printNightEdition();
    await render(<DailyCorner {...corner} />);
    expect(StyleSheet.flatten(screen.getByText(corner.label).props.style).color).toBe(nightEdition.accent);
    expect(StyleSheet.flatten(screen.getByText(/moon/).props.style).color).toBe(nightEdition.ink);
  });
});
