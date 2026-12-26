import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { touchTarget } from "../../tokens/Layout";
import { SectionIndexRow } from "./SectionIndexRow";

const sections = [
  { id: "news", name: "News", detail: "5 stories, page 2", drawing: <View testID="news" /> },
  { id: "sport", name: "Sport", detail: "1 story, page 5", drawing: <View testID="sport" /> },
];

/** The least room an entry takes before the row wraps. */
async function entryWidth(): Promise<unknown> {
  await render(<SectionIndexRow label="In this edition" sections={sections} onOpen={jest.fn()} />);
  return StyleSheet.flatten(screen.getByRole("link", { name: "News. 5 stories, page 2" }).props.style).flexBasis;
}

describe("SectionIndexRow", () => {
  it("opens the Section that is tapped, each with its drawing", async () => {
    const onOpen = jest.fn();
    await render(<SectionIndexRow label="In this edition" sections={sections} onOpen={onOpen} />);
    expect(screen.getByRole("header", { name: "In this edition" })).toBeOnTheScreen();
    expect(screen.getByTestId("news", { includeHiddenElements: true })).toBeOnTheScreen();
    const sport = screen.getByRole("link", { name: "Sport. 1 story, page 5" });
    expect(StyleSheet.flatten(sport.props.style).minHeight).toBe(touchTarget);
    await fireEvent.press(sport);
    expect(onOpen).toHaveBeenCalledWith("sport");
  });

  it("gives each Section more room at large text", async () => {
    expect(await entryWidth()).toBe(100);
    await screen.unmount();
    setLargestText();
    expect(await entryWidth()).toBeCloseTo(310);
  });
});
