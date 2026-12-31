import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { Colophon } from "./Colophon";

const props = {
  paperName: "The Masthead Daily",
  drawing: null,
  line: "That's the paper for Monday, 14 December.",
  nextLine: "Next edition 06:30.",
};

describe("Colophon", () => {
  it("ends the Edition with the Paper's name small, its closing line and the next edition", async () => {
    await render(<Colophon {...props} detail="22 stories from 14 of your sources, in 6 pages." />);

    expect(screen.getByText(props.line).parent?.parent?.props.accessibilityRole).toBe("summary");
    expect(StyleSheet.flatten(screen.getByText(props.paperName).props.style)).toMatchObject(
      resolveTypeRole("mastheadSmall").style,
    );
    expect(screen.getByText(props.line)).toBeOnTheScreen();
    expect(screen.getByText(props.nextLine)).toBeOnTheScreen();
    expect(screen.getByText("22 stories from 14 of your sources, in 6 pages.")).toBeOnTheScreen();
  });

  it("says what the Edition had to do without", async () => {
    await render(<Colophon {...props} notes={["Northgate Review didn’t answer in time."]} />);
    expect(screen.getByText("Northgate Review didn’t answer in time.")).toBeOnTheScreen();
  });

  it("prints a name the blackletter can't set whole in the headline face", async () => {
    await render(<Colophon {...props} paperName="Işığın Şehri" />);
    expect(StyleSheet.flatten(screen.getByText("Işığın Şehri").props.style)).toMatchObject({
      fontFamily: resolveTypeRole("mastheadPlainSmall").style.fontFamily,
    });
  });

  it("keeps its drawing away from VoiceOver", async () => {
    await render(<Colophon {...props} drawing={<Text>a cup</Text>} />);
    expect(screen.queryByText("a cup")).toBeNull();
    expect(screen.getByText("a cup", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("leaves the detail out on a quiet day", async () => {
    await render(<Colophon {...props} />);
    expect(screen.queryByText(/stories from/)).toBeNull();
  });

  it("puts what came of a link under it", async () => {
    const action = { label: "Print a paper now", onPress: () => undefined, note: "Nothing new has come in." };
    await render(<Colophon {...props} actions={[action]} />);
    expect(screen.getByRole("link", { name: "Print a paper now" })).toBeOnTheScreen();
    expect(screen.getByText("Nothing new has come in.")).toBeOnTheScreen();
  });

  it("ends with a quiet link in the accent when given one, after the colophon", async () => {
    const onPress = jest.fn();
    await render(<Colophon {...props} actions={[{ label: "Read another paper", onPress }]} />);

    const link = screen.getByRole("link", { name: "Read another paper" });
    expect(StyleSheet.flatten(screen.getByText("Read another paper").props.style).color).toBe(dayEdition.accent);
    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("ends with every link it is given, in order", async () => {
    const links = [
      { label: "Read another paper", onPress: () => undefined },
      { label: "Edit this paper", onPress: () => undefined },
    ];
    await render(<Colophon {...props} actions={links} />);
    expect(screen.getAllByRole("link").map((link) => link.props.accessibilityLabel ?? "")).toHaveLength(2);
    expect(screen.getAllByText(/paper$/).map((text) => text.props.children)).toEqual([
      "Read another paper",
      "Edit this paper",
    ]);
  });

  it("puts the next action right under the next line, before the links after the colophon", async () => {
    const onPress = jest.fn();
    await render(
      <Colophon
        {...props}
        detail="22 stories."
        nextAction={{ label: "Change the time", onPress }}
        actions={[{ label: "Read another paper", onPress: () => undefined }]}
      />,
    );

    const texts = screen.getAllByText(/./).map((text) => text.props.children);
    expect(texts.indexOf("Change the time")).toBe(texts.indexOf(props.nextLine) + 1);
    expect(texts.indexOf("Change the time")).toBeLessThan(texts.indexOf("Read another paper"));
    await fireEvent.press(screen.getByRole("link", { name: "Change the time" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("puts an invitation's heading, line and link before the other links", async () => {
    const onPress = jest.fn();
    await render(
      <Colophon
        {...props}
        detail="22 stories."
        invitation={{
          title: "Make it yours",
          line: "Choose its name, sections and sources.",
          action: { label: "Edit this paper", onPress },
        }}
        actions={[{ label: "Read another paper", onPress: () => undefined }]}
      />,
    );

    expect(screen.getByRole("header", { name: "Make it yours" })).toBeOnTheScreen();
    expect(
      screen
        .getAllByText(/./)
        .map((text) => text.props.children)
        .slice(-5),
    ).toEqual([
      "22 stories.",
      "Make it yours",
      "Choose its name, sections and sources.",
      "Edit this paper",
      "Read another paper",
    ]);
    await fireEvent.press(screen.getByRole("link", { name: "Edit this paper" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("has no link unless given one", async () => {
    await render(<Colophon {...props} />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("uses the night ink in the night edition", async () => {
    printNightEdition();
    await render(<Colophon {...props} detail="22 stories" />);

    expect(StyleSheet.flatten(screen.getByText(props.paperName).props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText(props.line).props.style).color).toBe(nightEdition.ink);
    expect(StyleSheet.flatten(screen.getByText("22 stories").props.style).color).toBe(nightEdition.muted);
  });
});
