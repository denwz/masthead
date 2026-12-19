import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { setLargestText, testWindowWidth } from "../../testing/LargeText";
import { space } from "../../tokens/Layout";
import { PaperShelf, paperShelfTestId, type ShelfPageEntry } from "./PaperShelf";

function entry(id: string, name: string, overrides: Partial<ShelfPageEntry> = {}): ShelfPageEntry {
  return {
    id,
    name,
    description: `About ${name}.`,
    frontPage: {
      dateLine: "Saturday, 19 December",
      headline: `${name} leads`,
      standfirst: null,
      source: "The Harbour Courier",
      picture: null,
      next: [],
    },
    current: false,
    accessibilityLabel: `${name}. About ${name}.`,
    onPress: jest.fn(),
    ...overrides,
  };
}

const pages = [
  entry("morning-brief", "The Morning Brief"),
  entry("world-desk", "The World Desk"),
  entry("technology-ledger", "The Technology Ledger"),
];

/** The caption under the pages is hidden from VoiceOver, so tests ask for hidden elements to read it. */
const hidden = { includeHiddenElements: true };

const pageWidth = Math.round(testWindowWidth * 0.8);
const step = pageWidth + space.m;

function settleOn(index: number): Promise<void> {
  return fireEvent(screen.getByTestId(paperShelfTestId), "momentumScrollEnd", {
    nativeEvent: { contentOffset: { x: index * step, y: 0 } },
  });
}

describe("PaperShelf", () => {
  it("lays the pages side by side in the order given, the next one showing at the edge", async () => {
    await render(<PaperShelf pages={pages} currentLine="You’re reading this one" />);

    expect(screen.getAllByRole("button").map((page) => page.props.accessibilityLabel)).toEqual(
      pages.map((page) => page.accessibilityLabel),
    );
    const scroll = screen.getByTestId(paperShelfTestId);
    expect(scroll.props.horizontal).toBe(true);
    expect(scroll.props.snapToInterval).toBe(step);
  });

  it("says which page is shown and its description, hidden from VoiceOver, which reads the page", async () => {
    await render(<PaperShelf pages={pages} currentLine="You’re reading this one" />);

    expect(screen.getByText("1 of 3", hidden)).toBeOnTheScreen();
    expect(screen.getByText("About The Morning Brief.", hidden)).toBeOnTheScreen();
    expect(screen.queryByText("1 of 3")).toBeNull();

    await settleOn(2);
    expect(screen.getByText("3 of 3", hidden)).toBeOnTheScreen();
    expect(screen.getByText("About The Technology Ledger.", hidden)).toBeOnTheScreen();

    await settleOn(9);
    expect(screen.getByText("3 of 3", hidden)).toBeOnTheScreen();
  });

  it("opens on the Paper being read, with the line under it", async () => {
    const reading = [pages[0] as ShelfPageEntry, { ...(pages[1] as ShelfPageEntry), current: true }];
    await render(<PaperShelf pages={reading} currentLine="You’re reading this one" />);

    expect(screen.getByText("2 of 2", hidden)).toBeOnTheScreen();
    expect(screen.getByText("You’re reading this one", hidden)).toBeOnTheScreen();
    expect(screen.getByTestId(paperShelfTestId).props.contentOffset).toEqual({ x: step, y: 0 });

    await settleOn(0);
    expect(screen.queryByText("You’re reading this one", hidden)).toBeNull();
  });

  it("leaves the description to the page when there is no front page", async () => {
    await render(<PaperShelf pages={[entry("world-desk", "The World Desk", { frontPage: null })]} currentLine="" />);
    expect(screen.getAllByText("About The World Desk.", hidden)).toHaveLength(1);
  });

  it("gives each page the screen's width at the largest text sizes", async () => {
    setLargestText();
    await render(<PaperShelf pages={pages} currentLine="" />);

    expect(screen.getByTestId(paperShelfTestId).props.snapToInterval).toBe(testWindowWidth - 2 * space.l + space.m);
    expect(screen.queryByText("About The Morning Brief.", hidden)).toBeOnTheScreen();
  });

  it("shows nothing under the pages when there are none", async () => {
    await render(<PaperShelf pages={[]} currentLine="" />);
    expect(screen.queryByText(/of 0/, hidden)).toBeNull();
  });
});
