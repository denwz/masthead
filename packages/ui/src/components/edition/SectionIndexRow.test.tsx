import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { touchTarget } from "../../tokens/Layout";
import { SectionIndexRow } from "./SectionIndexRow";

const sections = [
  { id: "news", name: "News", detail: "5 stories, page 2", drawing: <View testID="news" /> },
  { id: "sport", name: "Sport", detail: "1 story, page 5", drawing: <View testID="sport" /> },
];

describe("SectionIndexRow", () => {
  it("opens the Section that is tapped, each with its drawing", async () => {
    const onOpen = jest.fn();
    await render(
      <SectionIndexRow label="In this edition" sections={sections} width={300} perLine={2} onOpen={onOpen} />,
    );
    expect(screen.getByRole("header", { name: "In this edition" })).toBeOnTheScreen();
    expect(screen.getByTestId("news", { includeHiddenElements: true })).toBeOnTheScreen();
    const sport = screen.getByRole("link", { name: "Sport. 1 story, page 5" });
    expect(StyleSheet.flatten(sport.props.style).minHeight).toBe(touchTarget);
    await fireEvent.press(sport);
    expect(onOpen).toHaveBeenCalledWith("sport");
  });

  it("gives the Sections on a line equal room", async () => {
    await render(
      <SectionIndexRow label="In this edition" sections={sections} width={300} perLine={2} onOpen={jest.fn()} />,
    );
    const widths = screen.getAllByRole("link").map((link) => StyleSheet.flatten(link.props.style).width);
    expect(widths).toEqual([146, 146]);
  });
});
