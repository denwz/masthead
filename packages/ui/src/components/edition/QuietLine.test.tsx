import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { QuietLine } from "./QuietLine";

const line = "Quiet day in Sport. Nothing from your sources since yesterday.";

describe("QuietLine", () => {
  it("sets its line as a muted standfirst", async () => {
    await render(<QuietLine text={line} />);
    const style = StyleSheet.flatten(screen.getByText(line).props.style);

    expect(style).toMatchObject(resolveTypeRole("standfirst").style);
    expect(style.color).toBe(dayEdition.muted);
  });

  it("uses the night muted tone in the night edition", async () => {
    printNightEdition();
    await render(<QuietLine text={line} />);
    expect(StyleSheet.flatten(screen.getByText(line).props.style).color).toBe(nightEdition.muted);
  });
});
