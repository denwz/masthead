import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { resolveTypeRole, type TypeRoleName } from "../../tokens/TypeRoles";
import { StoryEnd } from "./StoryEnd";
import { type StoryBlock, StoryText } from "./StoryText";

const blocks: StoryBlock[] = [
  { kind: "heading", runs: [{ text: "What " }, { text: "next", em: true }] },
  {
    kind: "paragraph",
    runs: [
      { text: "Read " },
      { text: "the plan", url: "https://example.org/plan" },
      { text: " by ", em: true },
      { text: "all", strong: true },
    ],
  },
  { kind: "quote", runs: [{ text: "We were lucky." }] },
  { kind: "item", marker: "1.", runs: [{ text: "Repairs" }] },
  { kind: "item", runs: [{ text: "Until May." }] },
];

function fontOf(text: string): string | undefined {
  return StyleSheet.flatten(screen.getByText(text).props.style).fontFamily;
}

function fontIn(role: TypeRoleName): string | undefined {
  return resolveTypeRole(role).style.fontFamily;
}

describe("StoryText", () => {
  it("prints headings, emphasis, quotes and lists in the paper's own type", async () => {
    await render(<StoryText blocks={blocks} onOpenLink={jest.fn()} />);
    expect(screen.getByRole("header", { name: "What next" })).toBeOnTheScreen();
    expect(fontOf(" by ")).toBe(fontIn("bodyEmphasis"));
    expect(fontOf("all")).toBe(fontIn("bodyStrong"));
    for (const words of ["We were lucky.", "1.", "Repairs", "Until May."]) {
      expect(fontOf(words)).toBe(fontIn("body"));
    }
  });

  it("opens a link, and says under its own block when it did not open", async () => {
    const onOpenLink = jest.fn();
    const url = "https://example.org/plan";
    await render(<StoryText blocks={blocks} onOpenLink={onOpenLink} notice={{ url, line: "Not now." }} />);
    await fireEvent.press(screen.getByRole("link", { name: "the plan" }));
    expect(onOpenLink).toHaveBeenCalledWith(url);
    expect(screen.getAllByText("Not now.")).toHaveLength(1);
  });

  it("keeps two different links that touch apart, so VoiceOver finds both", async () => {
    const group = { text: "Record Group 330\n", url: "https://example.org/group" };
    const series = { text: "Series", url: "https://example.org/series" };
    const unit = { text: "Unit", em: true as const, url: "https://example.org/unit" };
    await render(<StoryText blocks={[{ kind: "quote", runs: [group, series, unit] }]} onOpenLink={jest.fn()} />);
    expect(screen.getAllByRole("link").map((link) => link.props.children)).toEqual([
      "Record Group 330",
      "Series",
      "Unit",
    ]);
    expect(screen.getByText("Record Group 330\nSeries\u200BUnit")).toBeOnTheScreen();
  });

  it("keeps one link one, when part of it is in italics", async () => {
    const url = "https://example.org/book";
    const runs = [
      { text: "The book ", url },
      { text: "Tides", em: true as const, url },
    ];
    await render(<StoryText blocks={[{ kind: "paragraph", runs }]} onOpenLink={jest.fn()} />);
    expect(screen.getByRole("link", { name: "The book " })).toBeOnTheScreen();
  });

  it("keeps a link in a heading", async () => {
    const onOpenLink = jest.fn();
    const heading: StoryBlock = { kind: "heading", runs: [{ text: "The wall", url: "https://example.org/wall" }] };
    await render(<StoryText blocks={[heading]} onOpenLink={onOpenLink} />);
    expect(screen.getByRole("header", { name: "The wall" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "The wall" }));
    expect(onOpenLink).toHaveBeenCalledWith("https://example.org/wall");
  });
});

describe("StoryEnd", () => {
  it("credits the story in one sentence, with links to its licence and the original", async () => {
    const licence = { name: "CC BY 4.0", onPress: jest.fn() };
    const link = { label: "See it at Futurity", onPress: jest.fn() };
    await render(
      <StoryEnd credit="Its text is printed in full, under" licence={licence} notes={["One.", "Two."]} link={link} />,
    );
    expect(screen.getByText("Its text is printed in full, under CC BY 4.0. One. Two.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "CC BY 4.0" }));
    await fireEvent.press(screen.getByRole("link", { name: "See it at Futurity" }));
    expect(licence.onPress).toHaveBeenCalledTimes(1);
    expect(link.onPress).toHaveBeenCalledTimes(1);
  });

  it("ends a story without a licence with its credit and notes alone", async () => {
    const link = { label: "See it at Futurity", onPress: jest.fn() };
    await render(<StoryEnd credit="It first appeared at Futurity." notes={["One."]} link={link} />);
    expect(screen.getByText("It first appeared at Futurity. One.")).toBeOnTheScreen();
  });
});
