import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { SectionIndex } from "./SectionIndex";

const sections = [
  { id: "news", name: "News", detail: "5 stories, page 2" },
  { id: "sport", name: "Sport", detail: "Quiet today, page 5" },
];

describe("SectionIndex", () => {
  it("heads the index with its label in the accent", async () => {
    await render(<SectionIndex label="In this edition" sections={sections} onOpen={jest.fn()} />);
    const label = screen.getByRole("header", { name: "In this edition" });
    expect(StyleSheet.flatten(label.props.style).color).toBe(dayEdition.accent);
  });

  it("lists each Section as a link that reads its name and detail", async () => {
    await render(<SectionIndex label="In this edition" sections={sections} onOpen={jest.fn()} />);

    expect(screen.getByRole("link", { name: "News. 5 stories, page 2" })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Sport. Quiet today, page 5" })).toBeOnTheScreen();
  });

  it("opens the Section that is tapped", async () => {
    const onOpen = jest.fn();
    await render(<SectionIndex label="In this edition" sections={sections} onOpen={onOpen} />);

    await fireEvent.press(screen.getByRole("link", { name: "Sport. Quiet today, page 5" }));
    expect(onOpen).toHaveBeenCalledWith("sport");
  });

  it("uses the night accent and ink in the night edition", async () => {
    printNightEdition();
    await render(<SectionIndex label="In this edition" sections={sections} onOpen={jest.fn()} />);

    expect(StyleSheet.flatten(screen.getByText("In this edition").props.style).color).toBe(nightEdition.accent);
    expect(StyleSheet.flatten(screen.getByText("News").props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText("5 stories, page 2").props.style).color).toBe(nightEdition.muted);
  });
});
