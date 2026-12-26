import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { smallPictureSize } from "../../tokens/Layout";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { resolveTypeRole, type TypeRoleName } from "../../tokens/TypeRoles";
import { AcrossStory, type AcrossStorySize } from "./AcrossStory";
import { Brief } from "./Brief";
import { ColumnStory } from "./ColumnStory";
import { LeadStory } from "./LeadStory";
import { PictureStory } from "./PictureStory";
import { SectionLead } from "./SectionLead";
import { SectionStory } from "./SectionStory";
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
  const roles: TypeRoleName[] = [
    "headlineLead",
    "headlineSection",
    "headline",
    "headlineColumn",
    "headlineBrief",
    "standfirst",
    "summary",
    "summaryColumn",
    "credit",
  ];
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

describe("a Front Page story without a summary", () => {
  it("keeps its headline as large as its neighbour's, with or without a picture", async () => {
    const { rerender } = await render(<TextStory headline={headline} source={source} />);
    expect(roleOf(headline)).toBe("headline");
    await rerender(<PictureStory headline={headline} source={source} renderImage={picture} />);
    expect(roleOf(headline)).toBe("headline");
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
});

describe("SectionLead", () => {
  it("sets a Section's main story large, with its summary and source, as one link", async () => {
    const onPress = jest.fn();
    await render(
      <SectionLead
        headline={headline}
        standfirst={standfirst}
        source={source}
        renderImage={picture}
        onPress={onPress}
      />,
    );

    expect(roleOf(headline)).toBe("headlineSection");
    expect(roleOf(standfirst)).toBe("summary");
    expect(roleOf(source)).toBe("credit");
    expect(hasPicture()).toBe(true);

    await fireEvent.press(screen.getByRole("link", { name: `${headline}. ${source}` }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("is as large without a picture or a summary", async () => {
    await render(<SectionLead headline={headline} source={source} />);
    expect(roleOf(headline)).toBe("headlineSection");
    expect(hasPicture()).toBe(false);
  });
});

describe("SectionStory", () => {
  it("shows a small picture beside its headline, a few lines of summary and its source, as one link", async () => {
    const onPress = jest.fn();
    await render(
      <SectionStory
        headline={headline}
        standfirst={standfirst}
        summaryLines={3}
        source={source}
        renderImage={picture}
        onPress={onPress}
      />,
    );

    expect(roleOf(headline)).toBe("headline");
    expect(screen.getByText(standfirst).props.numberOfLines).toBe(3);
    const well = screen.getByTestId("picture", { includeHiddenElements: true }).parent;
    expect(StyleSheet.flatten(well?.props.style)).toMatchObject({ width: smallPictureSize, height: smallPictureSize });

    await fireEvent.press(screen.getByRole("link", { name: `${headline}. ${source}` }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("leaves out the summary it does not have", async () => {
    await render(<SectionStory headline={headline} source={source} renderImage={picture} />);
    expect(screen.queryByText(standfirst)).toBeNull();
  });
});

describe("a story's Section, on the Front Page", () => {
  const story = { section: "Sport", headline, standfirst, source };

  it.each([
    { name: "LeadStory", element: <LeadStory {...story} /> },
    { name: "PictureStory", element: <PictureStory {...story} renderImage={picture} /> },
    { name: "TextStory", element: <TextStory {...story} /> },
  ])("$name prints it in the accent, and VoiceOver reads it after the headline", async ({ element }) => {
    await render(element);
    expect(StyleSheet.flatten(screen.getByText("Sport").props.style).color).toBe(dayEdition.accent);
    expect(screen.getByRole("link", { name: `${headline}. Sport. ${source}` })).toBeOnTheScreen();
  });
});

describe("a story with room for a few lines of summary", () => {
  it("prints no more than those, or all of it without a limit", async () => {
    const { rerender } = await render(
      <TextStory headline={headline} standfirst={standfirst} summaryLines={6} source={source} />,
    );
    expect(screen.getByText(standfirst).props.numberOfLines).toBe(6);
    await rerender(
      <PictureStory
        headline={headline}
        standfirst={standfirst}
        summaryLines={2}
        source={source}
        renderImage={picture}
      />,
    );
    expect(screen.getByText(standfirst).props.numberOfLines).toBe(2);
    await rerender(<TextStory headline={headline} standfirst={standfirst} source={source} />);
    expect(screen.getByText(standfirst).props.numberOfLines).toBeUndefined();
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

describe("ColumnStory", () => {
  it("sets the story smaller, with its Section, its lines of summary and its picture as tall as told", async () => {
    await render(
      <ColumnStory
        section="World"
        headline={headline}
        standfirst={standfirst}
        summaryLines={4}
        source={source}
        picture={{ height: 130, render: picture }}
      />,
    );
    expect(roleOf(headline)).toBe("headlineColumn");
    expect(roleOf(standfirst)).toBe("summaryColumn");
    expect(screen.getByText(standfirst).props.numberOfLines).toBe(4);
    expect(screen.getByRole("link", { name: `${headline}. World. ${source}` })).toBeOnTheScreen();
    const well = screen.getByTestId("picture", { includeHiddenElements: true }).parent;
    expect(StyleSheet.flatten(well?.props.style).height).toBe(130);
  });

  it("prints a story without a picture or a summary", async () => {
    await render(<ColumnStory headline={headline} source={source} />);
    expect(hasPicture()).toBe(false);
    expect(screen.queryByText(standfirst)).toBeNull();
  });
});

describe("a headline with a very long word", () => {
  it.each([
    ["LeadStory", LeadStory, "headlineLead"],
    ["SectionLead", SectionLead, "headlineSection"],
    ["TextStory", TextStory, "headline"],
    ["Brief", Brief, "headlineBrief"],
  ] as const)("is set smaller in %s, by the share it is given", async (_, Template, role) => {
    await render(<Template headline={headline} headlineScale={0.5} source={source} />);
    const { fontSize, lineHeight } = StyleSheet.flatten(screen.getByText(headline).props.style);
    const { style } = resolveTypeRole(role);
    expect([fontSize, lineHeight]).toEqual([Number(style.fontSize) / 2, Number(style.lineHeight) / 2]);
  });

  it("is set smaller under a picture too", async () => {
    await render(<PictureStory headline={headline} headlineScale={0.5} source={source} renderImage={picture} />);
    expect(StyleSheet.flatten(screen.getByText(headline).props.style).fontSize).toBe(10.5);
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

  it("is the brief's headline", async () => {
    await render(<Brief headline={headline} source={source} wrapZoomSource={zoom} />);
    expect(within(screen.getByTestId("zoom-source")).getByText(headline)).toBeOnTheScreen();
  });

  it("is a Section's main headline, or its picture when it has one", async () => {
    const { rerender } = await render(<SectionLead headline={headline} source={source} wrapZoomSource={zoom} />);
    expect(within(screen.getByTestId("zoom-source")).getByText(headline)).toBeOnTheScreen();

    await rerender(<SectionLead headline={headline} source={source} renderImage={picture} wrapZoomSource={zoom} />);
    const wrapped = screen.getByTestId("zoom-source", { includeHiddenElements: true });
    expect(within(wrapped).queryByTestId("picture", { includeHiddenElements: true })).not.toBeNull();
  });

  it("is the headline of a story in a column, or its picture when it has one", async () => {
    const { rerender } = await render(<ColumnStory headline={headline} source={source} wrapZoomSource={zoom} />);
    expect(within(screen.getByTestId("zoom-source")).getByText(headline)).toBeOnTheScreen();

    await rerender(
      <ColumnStory
        headline={headline}
        source={source}
        picture={{ height: 118, render: picture }}
        wrapZoomSource={zoom}
      />,
    );
    const wrapped = screen.getByTestId("zoom-source", { includeHiddenElements: true });
    expect(within(wrapped).queryByTestId("picture", { includeHiddenElements: true })).not.toBeNull();
  });

  it("is the small picture of a Section's later story", async () => {
    await render(<SectionStory headline={headline} source={source} renderImage={picture} wrapZoomSource={zoom} />);
    const wrapped = screen.getByTestId("zoom-source", { includeHiddenElements: true });
    expect(within(wrapped).queryByTestId("picture", { includeHiddenElements: true })).not.toBeNull();
    expect(within(wrapped).queryByText(headline)).toBeNull();
  });
});

describe("AcrossStory", () => {
  it.each([
    ["lead", "headlineLead", "standfirst"],
    ["sectionLead", "headlineSection", "summary"],
    ["later", "headline", "summary"],
  ] as [AcrossStorySize, TypeRoleName, TypeRoleName][])(
    "sets a %s story in its own type, as one link",
    async (size, headlineRole, summaryRole) => {
      const onPress = jest.fn();
      await render(
        <AcrossStory {...{ size, headline, standfirst, source, onPress }} section="News" textWidth={400} gap={22} />,
      );
      expect(roleOf(headline)).toBe(headlineRole);
      expect(roleOf(standfirst)).toBe(summaryRole);
      expect(hasPicture()).toBe(false);
      await fireEvent.press(screen.getByRole("link", { name: `${headline}. News. ${source}` }));
      expect(onPress).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    [true, "row"],
    [false, undefined],
  ])("keeps its words to their width, beside its picture or under it (%s)", async (wordsBeside, direction) => {
    await render(
      <AcrossStory
        {...{ size: "later", headline, source }}
        textWidth={300}
        picture={{ width: 240, height: 160, wordsBeside, render: picture }}
        gap={22}
        onPress={jest.fn()}
      />,
    );
    const words = screen.getByText(headline).parent;
    expect(hasPicture()).toBe(true);
    expect(StyleSheet.flatten(words?.props.style).width).toBe(300);
    expect(StyleSheet.flatten(words?.parent?.props.style).flexDirection).toBe(direction);
    expect(screen.queryByText(standfirst)).toBeNull();
  });
});
