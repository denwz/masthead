import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { ShelfPage, type ShelfPageProps } from "./ShelfPage";

const frontPage = {
  dateLine: "Saturday, 19 December",
  headline: "Smallsat partnerships released",
  standfirst: "NASA has released the solicitation.",
  source: "NASA",
  picture: <Text>picture</Text>,
  next: ["New crackdown on antisocial behaviour", "Prague shoppers snap up trees"],
};

function props(overrides: Partial<ShelfPageProps> = {}): ShelfPageProps {
  return {
    name: "The Morning Brief",
    description: "The day’s news, in one paper.",
    frontPage,
    current: false,
    accessibilityLabel: "The Morning Brief. The day’s news, in one paper. Today: Smallsat partnerships released",
    width: 312,
    large: false,
    onPress: jest.fn(),
    ...overrides,
  };
}

function pageStyle(): Record<string, unknown> {
  return StyleSheet.flatten(screen.getByRole("button").props.style) as Record<string, unknown>;
}

describe("ShelfPage", () => {
  it("is one button, read as its label, that chooses the Paper", async () => {
    const onPress = jest.fn();
    await render(<ShelfPage {...props({ onPress })} />);

    const page = screen.getByRole("button", {
      name: "The Morning Brief. The day’s news, in one paper. Today: Smallsat partnerships released",
    });
    await fireEvent.press(page);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("prints a name the blackletter can't set whole in the headline face", async () => {
    await render(<ShelfPage {...props({ name: "Işığın Şehri" })} />);
    expect(StyleSheet.flatten(screen.getByText("Işığın Şehri").props.style)).toMatchObject({
      fontFamily: resolveTypeRole("mastheadPlainSmall").style.fontFamily,
    });
  });

  it("prints a mini front page: the name in the masthead face, the date, the picture, the lead and two headlines", async () => {
    await render(<ShelfPage {...props()} />);

    expect(StyleSheet.flatten(screen.getByText("The Morning Brief").props.style)).toMatchObject({
      fontFamily: resolveTypeRole("mastheadSmall").style.fontFamily,
    });
    expect(screen.getByText("The Morning Brief").props.numberOfLines).toBe(1);
    expect(screen.getByText("Saturday, 19 December")).toBeOnTheScreen();
    expect(screen.getByText("picture", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText(frontPage.headline).props.numberOfLines).toBe(4);
    expect(screen.getByText(frontPage.standfirst).props.numberOfLines).toBe(3);
    for (const headline of frontPage.next) {
      expect(screen.getByText(headline)).toBeOnTheScreen();
    }
    expect(screen.queryByText("The day’s news, in one paper.")).toBeNull();
    expect(pageStyle()).toMatchObject({ width: 312, minHeight: 312 * 1.3, borderColor: dayEdition.rule });
  });

  it("leaves out the well when the lead has no picture, and the standfirst when there is none", async () => {
    await render(<ShelfPage {...props({ frontPage: { ...frontPage, picture: null, standfirst: null } })} />);

    expect(screen.queryByText("picture", { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText(frontPage.headline)).toBeOnTheScreen();
  });

  it("frames the Paper being read in the accent", async () => {
    await render(<ShelfPage {...props({ current: true })} />);
    expect(pageStyle()).toMatchObject({ borderColor: dayEdition.accent, borderWidth: 2 });
  });

  it("shows the description in the page's body, without a date, when there is no front page", async () => {
    await render(<ShelfPage {...props({ frontPage: null })} />);

    expect(StyleSheet.flatten(screen.getByText("The day’s news, in one paper.").props.style)).toMatchObject({
      fontFamily: resolveTypeRole("standfirst").style.fontFamily,
    });
    expect(screen.queryByText("Saturday, 19 December")).toBeNull();
    expect(screen.queryByText(frontPage.headline)).toBeNull();
  });

  it("credits the lead's source in the credit role, at every text size (tenet 8)", async () => {
    for (const large of [false, true]) {
      const { unmount } = await render(<ShelfPage {...props({ large })} />);
      expect(StyleSheet.flatten(screen.getByText("NASA").props.style)).toMatchObject({
        fontFamily: resolveTypeRole("credit").style.fontFamily,
      });
      await unmount();
    }
  });

  it("keeps only the whole lead headline at the largest text sizes", async () => {
    await render(<ShelfPage {...props({ large: true })} />);

    expect(screen.getByText(frontPage.headline).props.numberOfLines).toBeUndefined();
    expect(screen.queryByText(frontPage.standfirst)).toBeNull();
    expect(screen.queryByText(frontPage.next[0] as string)).toBeNull();
    expect(screen.getByText(frontPage.source)).toBeOnTheScreen();
    expect(pageStyle().minHeight).toBeUndefined();
  });

  it("uses the night palette in the night edition", async () => {
    printNightEdition();
    await render(<ShelfPage {...props({ current: true })} />);

    expect(pageStyle()).toMatchObject({ borderColor: nightEdition.accent, backgroundColor: nightEdition.paper });
    expect(StyleSheet.flatten(screen.getByText(frontPage.headline).props.style).color).toBe(nightEdition.ink);
  });
});
