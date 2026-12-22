import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { printNightEdition } from "../../testing/NightEdition";
import { touchTarget } from "../../tokens/Layout";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { WordSwitch } from "./WordSwitch";

async function print(on: boolean, onChange: (on: boolean) => void = () => undefined): Promise<void> {
  await render(<WordSwitch label="Tell me when it arrives" on={on} onWord="On" offWord="Off" onChange={onChange} />);
}

function colourOf(word: string): unknown {
  return StyleSheet.flatten(screen.getByText(word).props.style).color;
}

describe("WordSwitch", () => {
  it("is one switch that reads its label and its state, and turns the other way on a tap", async () => {
    const onChange = jest.fn();
    await print(false, onChange);
    const control = screen.getByRole("switch", { name: "Tell me when it arrives" });
    expect(control).not.toBeChecked();
    expect(screen.queryByRole("radio")).toBeNull();
    await fireEvent.press(control);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("turns off when it is on", async () => {
    const onChange = jest.fn();
    await print(true, onChange);
    expect(screen.getByRole("switch")).toBeChecked();
    await fireEvent.press(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it("sets the chosen word in ink and the other muted", async () => {
    await print(false);
    expect(colourOf("Off")).toBe(dayEdition.ink);
    expect(colourOf("On")).toBe(dayEdition.muted);
  });

  it("takes the tap along the whole row, which is tall enough for a finger", async () => {
    await print(false);
    const row = StyleSheet.flatten(screen.getByRole("switch").props.style);
    expect(row.flexDirection).toBe("row");
    expect(row.minHeight).toBe(touchTarget);
  });

  it("puts the words under the label at the largest text, and prints in the night edition", async () => {
    printNightEdition();
    setLargestText();
    await print(true);
    expect(StyleSheet.flatten(screen.getByRole("switch").props.style).flexDirection).toBe("column");
    expect(screen.getByText("Tell me when it arrives").props.numberOfLines).toBeUndefined();
    expect(colourOf("On")).toBe(nightEdition.ink);
  });
});
