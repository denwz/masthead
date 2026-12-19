import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { nightEdition } from "../../tokens/Palette";
import { resolveTypeRole, type TypeRoleName } from "../../tokens/TypeRoles";
import { Brief } from "./Brief";
import { LeadStory } from "./LeadStory";
import { PictureStory } from "./PictureStory";
import { TextStory } from "./TextStory";

const headline = "Coastal towns agree a shared plan";
const standfirst = "Eleven councils will pool their sea-defence budgets.";
const source = "The Harbour Courier";

function picture(): React.JSX.Element {
  return <View testID="picture" />;
}

function roleOf(text: string): TypeRoleName | undefined {
  const fontSize = StyleSheet.flatten(screen.getByText(text).props.style).fontSize;
  const fontFamily = StyleSheet.flatten(screen.getByText(text).props.style).fontFamily;
  const roles: TypeRoleName[] = ["headlineLead", "headline", "headlineBrief", "standfirst", "summary", "credit"];
  return roles.find((role) => {
    const { style } = resolveTypeRole(role);
    return style.fontSize === fontSize && style.fontFamily === fontFamily;
  });
}

function hasPicture(): boolean {
  return screen.queryByTestId("picture", { includeHiddenElements: true }) !== null;
}

describe("LeadStory", () => {
  it("sets the headline large, the standfirst and the source, as one link", async () => {
    const onPress = jest.fn();
    await render(
      <LeadStory headline={headline} standfirst={standfirst} source={source} renderImage={picture} onPress={onPress} />,
    );

    expect(roleOf(headline)).toBe("headlineLead");
    expect(roleOf(standfirst)).toBe("standfirst");
    expect(roleOf(source)).toBe("credit");
    expect(hasPicture()).toBe(true);

    await fireEvent.press(screen.getByRole("link", { name: `${headline}. ${source}` }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("leaves out the picture and standfirst it does not have", async () => {
    await render(<LeadStory headline={headline} source={source} onPress={jest.fn()} />);

    expect(hasPicture()).toBe(false);
    expect(screen.queryByText(standfirst)).toBeNull();
  });
});

describe("PictureStory", () => {
  it("shows its picture, headline, standfirst as story text and source, as one link", async () => {
    const onPress = jest.fn();
    await render(
      <PictureStory
        headline={headline}
        standfirst={standfirst}
        source={source}
        renderImage={picture}
        onPress={onPress}
      />,
    );

    expect(hasPicture()).toBe(true);
    expect(roleOf(headline)).toBe("headline");
    expect(roleOf(standfirst)).toBe("summary");
    expect(roleOf(source)).toBe("credit");

    await fireEvent.press(screen.getByRole("link", { name: `${headline}. ${source}` }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("caps its story text at twice its size", async () => {
    await render(
      <PictureStory
        headline={headline}
        standfirst={standfirst}
        source={source}
        renderImage={picture}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText(standfirst).props.maxFontSizeMultiplier).toBe(2);
    expect(screen.getByText(source).props.maxFontSizeMultiplier).toBe(2);
  });
});

describe("TextStory", () => {
  it("shows its headline, standfirst as story text and source, as one link", async () => {
    const onPress = jest.fn();
    await render(<TextStory headline={headline} standfirst={standfirst} source={source} onPress={onPress} />);

    expect(hasPicture()).toBe(false);
    expect(roleOf(headline)).toBe("headline");
    expect(roleOf(standfirst)).toBe("summary");
    expect(roleOf(source)).toBe("credit");

    await fireEvent.press(screen.getByRole("link", { name: `${headline}. ${source}` }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("Brief", () => {
  it("shows a short headline and its source, as one link", async () => {
    const onPress = jest.fn();
    await render(<Brief headline={headline} source={source} onPress={onPress} />);

    expect(hasPicture()).toBe(false);
    expect(roleOf(headline)).toBe("headlineBrief");
    expect(roleOf(source)).toBe("credit");

    await fireEvent.press(screen.getByRole("link", { name: `${headline}. ${source}` }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("shows its picture when it has one", async () => {
    await render(<Brief headline={headline} source={source} renderImage={picture} onPress={jest.fn()} />);
    expect(hasPicture()).toBe(true);
  });
});

describe("stories in the night edition", () => {
  it("print in night ink with a muted source", async () => {
    printNightEdition();
    await render(<TextStory headline={headline} standfirst={standfirst} source={source} onPress={jest.fn()} />);

    expect(StyleSheet.flatten(screen.getByText(headline).props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText(standfirst).props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText(source).props.style).color).toBe(nightEdition.muted);
  });
});

describe("the zoom source", () => {
  function zoom(source: React.ReactElement): React.JSX.Element {
    return <View testID="zoom-source">{source}</View>;
  }

  it("is the picture when the story has one", async () => {
    await render(
      <PictureStory
        headline={headline}
        standfirst={standfirst}
        source={source}
        renderImage={picture}
        wrapZoomSource={zoom}
      />,
    );
    const wrapped = screen.getByTestId("zoom-source", { includeHiddenElements: true });
    expect(within(wrapped).queryByTestId("picture", { includeHiddenElements: true })).not.toBeNull();
    expect(within(wrapped).queryByText(headline)).toBeNull();
  });

  it("is the headline when the story has no picture", async () => {
    await render(<TextStory headline={headline} standfirst={standfirst} source={source} wrapZoomSource={zoom} />);
    expect(within(screen.getByTestId("zoom-source")).getByText(headline)).toBeOnTheScreen();
  });

  it("is the lead's headline, or its picture when it has one", async () => {
    const { rerender } = await render(<LeadStory headline={headline} source={source} wrapZoomSource={zoom} />);
    expect(within(screen.getByTestId("zoom-source")).getByText(headline)).toBeOnTheScreen();

    await rerender(<LeadStory headline={headline} source={source} renderImage={picture} wrapZoomSource={zoom} />);
    const wrapped = screen.getByTestId("zoom-source", { includeHiddenElements: true });
    expect(within(wrapped).queryByTestId("picture", { includeHiddenElements: true })).not.toBeNull();
  });

  it("is the brief's headline, or its picture when it has one", async () => {
    const { rerender } = await render(<Brief headline={headline} source={source} wrapZoomSource={zoom} />);
    expect(within(screen.getByTestId("zoom-source")).getByText(headline)).toBeOnTheScreen();

    await rerender(<Brief headline={headline} source={source} renderImage={picture} wrapZoomSource={zoom} />);
    const wrapped = screen.getByTestId("zoom-source", { includeHiddenElements: true });
    expect(within(wrapped).queryByTestId("picture", { includeHiddenElements: true })).not.toBeNull();
  });
});
