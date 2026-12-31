import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { dayEdition } from "../tokens/Palette";
import { resolveTypeRole, typeRoleNames, typeRoles } from "../tokens/TypeRoles";
import { Type } from "./Type";

describe("Type", () => {
  it.each(typeRoleNames)("sets %s with its font, size and scale limit", async (role) => {
    await render(<Type role={role}>Sample</Type>);
    const text = screen.getByText("Sample");
    const resolved = resolveTypeRole(role);

    expect(StyleSheet.flatten(text.props.style)).toMatchObject(resolved.style);
    expect(text.props.maxFontSizeMultiplier).toBe(resolved.maxFontSizeMultiplier);
  });

  it("uses ink unless given another tone", async () => {
    await render(<Type role="body">Ink</Type>);
    expect(StyleSheet.flatten(screen.getByText("Ink").props.style).color).toBe(dayEdition.ink);
  });

  it("uses the palette colour for the tone it is given", async () => {
    await render(
      <Type role="sectionTitle" tone="accent">
        World & Nation
      </Type>,
    );
    expect(StyleSheet.flatten(screen.getByText("World & Nation").props.style).color).toBe(dayEdition.accent);
  });

  it("sets a role smaller by the scale it is given, keeping its font and scale limit", async () => {
    await render(
      <Type role="headline" sizeScale={0.5}>
        Half
      </Type>,
    );
    const text = screen.getByText("Half");
    const style = StyleSheet.flatten(text.props.style);

    expect(style.fontSize).toBe(typeRoles.headline.size * 0.5);
    expect(style.lineHeight).toBe((typeRoles.headline.lineHeight ?? 0) * 0.5);
    expect(style.fontFamily).toBe(resolveTypeRole("headline").style.fontFamily);
    expect(text.props.maxFontSizeMultiplier).toBe(resolveTypeRole("headline").maxFontSizeMultiplier);
  });

  it("lets layout styles through without losing the role", async () => {
    await render(
      <Type role="caption" style={{ textAlign: "center" }}>
        Centred
      </Type>,
    );
    const style = StyleSheet.flatten(screen.getByText("Centred").props.style);
    expect(style.textAlign).toBe("center");
    expect(style.fontFamily).toBe(resolveTypeRole("caption").style.fontFamily);
  });

  it.each([
    [
      { marginTop: 20, paddingBottom: 12 },
      { marginTop: 20, marginBottom: 0, paddingTop: 0, paddingBottom: 12 },
    ],
    [
      { marginVertical: 8, paddingVertical: 12 },
      { marginTop: 8, marginBottom: 8, paddingTop: 12, paddingBottom: 12 },
    ],
    [
      { margin: 4, marginTop: 0, padding: 6 },
      { marginTop: 0, marginBottom: 4, paddingTop: 6, paddingBottom: 6 },
    ],
  ])("adds the space a screen asks for to the room a tight headline needs: %j", async (asked, space) => {
    await render(
      <Type role="headlineLead" style={[asked]}>
        Žižkov
      </Type>,
    );
    const style = StyleSheet.flatten(screen.getByText("Žižkov").props.style);
    const room = resolveTypeRole("headlineLead").style;

    expect(style.marginTop).toBe(Number(room.marginTop) + space.marginTop);
    expect(style.marginBottom).toBe(Number(room.marginBottom) + space.marginBottom);
    expect(style.paddingTop).toBe(Number(room.paddingTop) + space.paddingTop);
    expect(style.paddingBottom).toBe(Number(room.paddingBottom) + space.paddingBottom);
  });
});
