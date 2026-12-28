import { describe, expect, it } from "@jest/globals";

import { nameplateRole, nameplateRoom } from "./Nameplate";
import { typeRoles } from "./TypeRoles";

describe("nameplateRole", () => {
  it.each(["The Morning Brief", "L’Écho du matin", "Süddeutsche Straße", "Köpenhamn & Åre", "Señor 2027!"])(
    "prints %s in blackletter",
    (name) => {
      expect(nameplateRole(name, "large")).toBe("masthead");
      expect(nameplateRole(name, "small")).toBe("mastheadSmall");
    },
  );

  it.each(["Işığın Şehri", "İstanbul", "Łódź dziś", "Příbram", "Știri", "Ελλάδα", "Новини"])(
    "prints %s in the headline face, whole",
    (name) => {
      expect(nameplateRole(name, "large")).toBe("mastheadPlain");
      expect(nameplateRole(name, "small")).toBe("mastheadPlainSmall");
      expect(typeRoles.mastheadPlain.font).toBe(typeRoles.headlineLead.font);
    },
  );

  it("reads an accent typed as its own character as the letter it makes", () => {
    expect(nameplateRole("Cafe\u0301", "large")).toBe("masthead");
    expect(nameplateRole("S\u0327ehir", "large")).toBe("mastheadPlain");
  });

  it("prints a name in the headline face for each letter the font file lacks", () => {
    // Every letter from ā to ž without a glyph in UnifrakturMaguntia 400 (package version 0.4.1), and "÷".
    const missing =
      "÷ĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİıĲĳĴĵĶķĸĹĺĻļĽľĿŀŁłŃńŅņŇňŉŊŋŌōŎŏŐőŔŕŖŗŘřŚśŜŝŞşŢţŤťŦŧŨũŪūŬŭŮůŰűŲųŴŵŶŷŹźŻż";
    expect([...missing].filter((letter) => nameplateRole(letter, "large") === "masthead")).toEqual([]);
  });
});

describe("nameplateRoom", () => {
  // Measured in the font files, as a share of the text size: the letters that reach furthest past their own width
  // ("ſ" and "ľ", just ahead of "f") and past the top of the line ("Ì" and "Å", just ahead of "İ").
  it.each([
    { role: "masthead", beside: 0.054, above: 0.147 },
    { role: "mastheadPlain", beside: 0.13, above: 0.166 },
  ] as const)("holds the letters of $role that reach outside their box, at the largest size", (face) => {
    const { size, maxScale = 1, letterSpacing = 0 } = typeRoles[face.role];
    expect(nameplateRoom.beside).toBeGreaterThan((face.beside * size - letterSpacing) * maxScale);
    expect(nameplateRoom.above).toBeGreaterThan(face.above * size * maxScale);
  });
});
