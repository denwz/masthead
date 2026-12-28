import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { printNightEdition } from "../../testing/NightEdition";
import { nightEdition } from "../../tokens/Palette";
import { resolveTypeRole, typeRoles } from "../../tokens/TypeRoles";
import { Masthead } from "./Masthead";

const paperName = "The Masthead Daily";
const mastheadSize = typeRoles.masthead.size;

function layout(width: number): { nativeEvent: { layout: { x: number; y: number; width: number; height: number } } } {
  return { nativeEvent: { layout: { x: 0, y: 0, width, height: 0 } } };
}

type NameSetting = { fontSize: number | undefined; shrinksToFit: boolean; ellipsizeMode: string | undefined };

async function setName(widths: { available?: number; name?: number }): Promise<NameSetting> {
  await render(<Masthead paperName={paperName} dateLine="Monday, 14 December 2026" />);
  const [measuring, name] = screen.getAllByText(paperName, { includeHiddenElements: true });
  const nameBox = name?.parent?.parent;
  if (measuring === undefined || !nameBox) {
    throw new Error("Masthead drew no measuring copy or no name");
  }
  if (widths.name !== undefined) {
    await fireEvent(measuring, "layout", layout(widths.name));
  }
  if (widths.available !== undefined) {
    await fireEvent(nameBox, "layout", layout(widths.available));
  }
  const header = screen.getByRole("header", { name: paperName });
  return {
    fontSize: StyleSheet.flatten(header.props.style).fontSize,
    shrinksToFit: header.props.adjustsFontSizeToFit === true,
    ellipsizeMode: header.props.ellipsizeMode,
  };
}

describe("Masthead", () => {
  it("sets the Paper's name as the page header in blackletter, on one line", async () => {
    await render(<Masthead paperName={paperName} dateLine="Monday, 14 December 2026" />);
    const name = screen.getByRole("header", { name: paperName });

    expect(name.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(name.props.style).fontFamily).toBe(resolveTypeRole("masthead").style.fontFamily);
  });

  it("sets a name that blackletter can't write whole in the headline face", async () => {
    await render(<Masthead paperName="Işığın Şehri" dateLine="Monday, 14 December 2026" />);
    const faces = screen
      .getAllByText("Işığın Şehri", { includeHiddenElements: true })
      .map((name) => StyleSheet.flatten(name.props.style).fontFamily);
    expect(new Set(faces)).toEqual(new Set([resolveTypeRole("headlineLead").style.fontFamily]));
  });

  it("lets the name shrink to fit until it has measured it, so a late measurement never cuts it short", async () => {
    expect(await setName({})).toMatchObject({ fontSize: mastheadSize, shrinksToFit: true });
    expect(await setName({ available: 360 })).toMatchObject({ fontSize: mastheadSize, shrinksToFit: true });
  });

  it("lets a name that fits at 0.65 of its size or more shrink to fit", async () => {
    expect(await setName({ available: 360, name: 300 })).toMatchObject({ fontSize: mastheadSize, shrinksToFit: true });
    expect(await setName({ available: 360, name: 553 })).toMatchObject({ fontSize: mastheadSize, shrinksToFit: true });
  });

  it("sets a longer name at 0.65 of its size and cuts it short with an ellipsis", async () => {
    const setting = await setName({ available: 360, name: 900 });

    expect(setting.fontSize).toBeCloseTo(mastheadSize * 0.65);
    expect(setting.shrinksToFit).toBe(false);
    expect(setting.ellipsizeMode).toBe("tail");
  });

  it("lets a name shrink as far at the largest text as at the default size", async () => {
    setLargestText();
    // "The Technology Ledger" at the largest size of a nameplate, on the narrowest iPhone.
    expect(await setName({ available: 288, name: 506 })).toMatchObject({ shrinksToFit: true });
    const setting = await setName({ available: 288, name: 900 });
    expect(setting.shrinksToFit).toBe(false);
    expect((setting.fontSize ?? 0) * (typeRoles.masthead.maxScale ?? 1)).toBeCloseTo(mastheadSize * 0.65);
  });

  it("keeps the measuring copy of the name away from VoiceOver", async () => {
    await render(<Masthead paperName={paperName} dateLine="Monday, 14 December 2026" />);
    expect(screen.getAllByText(paperName)).toHaveLength(1);
  });

  it("shows the date line, and the page line when there is one", async () => {
    await render(<Masthead paperName={paperName} dateLine="Monday, 14 December 2026" pageLine="Page 1 of 6" />);

    expect(screen.getByText("Monday, 14 December 2026")).toBeOnTheScreen();
    expect(screen.getByText("Page 1 of 6")).toBeOnTheScreen();
  });

  it("leaves the page line out when it is not given", async () => {
    await render(<Masthead paperName={paperName} dateLine="Monday, 14 December 2026" />);
    expect(screen.queryByText(/Page/)).toBeNull();
  });

  it("prints in night ink in the night edition", async () => {
    printNightEdition();
    await render(<Masthead paperName={paperName} dateLine="Monday" pageLine="Page 1 of 6" />);

    expect(StyleSheet.flatten(screen.getByRole("header", { name: paperName }).props.style).color).toBe(
      nightEdition.ink,
    );
    expect(StyleSheet.flatten(screen.getByText("Page 1 of 6").props.style).color).toBe(nightEdition.muted);
  });

  describe("on a wide page", () => {
    const date = "Monday, 14 December 2026";
    const drawings = { before: <View testID="sun" />, after: <View testID="moon" /> };

    it("sets the name larger, between its drawings, which VoiceOver skips", async () => {
      await render(<Masthead paperName={paperName} dateLine={date} wide={{ nameScale: 1.8, ...drawings }} />);
      const name = screen.getByRole("header", { name: paperName });
      expect(StyleSheet.flatten(name.props.style).fontSize).toBeCloseTo(mastheadSize * 1.8);
      expect(screen.queryByTestId("sun")).toBeNull();
      expect(screen.getByTestId("sun", { includeHiddenElements: true })).toBeOnTheScreen();
      expect(screen.getByTestId("moon", { includeHiddenElements: true })).toBeOnTheScreen();
    });

    it("cuts a name short only when the larger name can't shrink enough", async () => {
      await render(<Masthead paperName={paperName} dateLine={date} wide={{ nameScale: 1.8, ...drawings }} />);
      const [measuring, name] = screen.getAllByText(paperName, { includeHiddenElements: true });
      await fireEvent(measuring as NonNullable<typeof measuring>, "layout", layout(400));
      const box = name?.parent?.parent as NonNullable<typeof name>;
      await fireEvent(box, "layout", layout(500));
      expect(screen.getByRole("header", { name: paperName }).props.adjustsFontSizeToFit).toBe(true);
      await fireEvent(box, "layout", layout(400));
      const header = screen.getByRole("header", { name: paperName });
      expect(header.props.adjustsFontSizeToFit).toBe(false);
      expect(StyleSheet.flatten(header.props.style).fontSize).toBeCloseTo(mastheadSize * 1.8 * 0.65);
    });

    it("says what the paper holds in the row of the date, or in a row of its own", async () => {
      const text = "18 stories, about 9 minutes.";
      const wide = { nameScale: 1, ...drawings };
      await render(
        <Masthead paperName={paperName} dateLine={date} wide={{ ...wide, opening: { text, besideDate: true } }} />,
      );
      expect(screen.getByText(text).parent).toBe(screen.getByText(date).parent);
      await screen.rerender(
        <Masthead paperName={paperName} dateLine={date} wide={{ ...wide, opening: { text, besideDate: false } }} />,
      );
      expect(screen.getByText(text).parent).not.toBe(screen.getByText(date).parent);
    });
  });
});
