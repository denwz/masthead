import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { Article, type ArticleProps } from "./Article";

const headline = "Can lab-grown coral save threatened reefs?";
const label = "Read the full story at Mongabay";

function picture(): React.JSX.Element {
  return <View testID="picture" />;
}

function article(overrides: Partial<ArticleProps> = {}): React.JSX.Element {
  return (
    <Article
      headline={headline}
      source="Mongabay"
      byline="Sam Lee, Abhishyant Kidangoor"
      published="Published 08:41"
      standfirst="As coral reefs around the world face increasing threats…"
      renderImage={picture}
      action={{ label, onPress: jest.fn() }}
      {...overrides}
    />
  );
}

function fontOf(text: string): string | undefined {
  return StyleSheet.flatten(screen.getByText(text).props.style).fontFamily;
}

describe("Article", () => {
  it("reads in the signed-off order: picture, headline, source, byline, time, standfirst, action", async () => {
    await render(article());
    const order = screen
      .getAllByText(/./, { includeHiddenElements: true })
      .map((element) => element.props.children as string);
    expect(order).toEqual([
      headline,
      "Mongabay",
      "Sam Lee, Abhishyant Kidangoor",
      "Published 08:41",
      "As coral reefs around the world face increasing threats…",
      label,
    ]);
    expect(screen.getByRole("image", { name: headline })).toBeOnTheScreen();
  });

  it("sets the headline as a header and the standfirst as reading text", async () => {
    await render(article());
    expect(screen.getByRole("header", { name: headline })).toBeOnTheScreen();
    expect(fontOf(headline)).toBe(resolveTypeRole("headlineLead").style.fontFamily);
    expect(fontOf("As coral reefs around the world face increasing threats…")).toBe(
      resolveTypeRole("body").style.fontFamily,
    );
  });

  it("draws a hairline and no picture well for a story without a picture", async () => {
    await render(article({ renderImage: undefined, standfirst: undefined, byline: undefined }));
    expect(screen.queryByRole("image")).toBeNull();
    expect(screen.queryByText("Sam Lee, Abhishyant Kidangoor")).toBeNull();
    expect(screen.getAllByText(/./).map((element) => element.props.children as string)).toEqual([
      headline,
      "Mongabay",
      "Published 08:41",
      label,
    ]);
  });

  it("offers the publisher's page as a link in the accent", async () => {
    const onPress = jest.fn();
    await render(article({ action: { label, onPress } }));
    const link = screen.getByRole("link", { name: label });

    expect(StyleSheet.flatten(link.props.style).backgroundColor).toBe(dayEdition.accent);
    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("prints a notice under the action when it has one", async () => {
    await render(article({ notice: "The full story needs a connection. Try again when you’re online." }));
    expect(screen.getByText("The full story needs a connection. Try again when you’re online.")).toBeOnTheScreen();
  });

  it("lands the opening transition on the picture, or on the headline without one", async () => {
    const zoom = (target: React.ReactElement): React.JSX.Element => <View testID="zoom-target">{target}</View>;
    const { rerender } = await render(article({ wrapZoomTarget: zoom }));
    expect(within(screen.getByTestId("zoom-target")).getByRole("image", { name: headline })).toBeOnTheScreen();

    await rerender(article({ wrapZoomTarget: zoom, renderImage: undefined }));
    expect(within(screen.getByTestId("zoom-target")).getByText(headline)).toBeOnTheScreen();
  });

  it("uses the night accent in the night edition", async () => {
    printNightEdition();
    await render(article());
    expect(StyleSheet.flatten(screen.getByRole("link").props.style).backgroundColor).toBe(nightEdition.accent);
  });
});
