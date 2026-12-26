import { describe, expect, it } from "@jest/globals";

import { nameplateOverhang, nameplateRole } from "./Nameplate";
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

describe("nameplateOverhang", () => {
  it("has room for the letter that reaches furthest past its width, and takes none from the name", () => {
    const furthest = 0.0533; // of the text size: the long s of UnifrakturMaguntia; "f" reaches 0.045
    const { size, maxScale } = typeRoles.masthead;
    expect(nameplateOverhang.paddingHorizontal).toBeGreaterThan(furthest * size * (maxScale ?? 1));
    expect(nameplateOverhang.marginHorizontal).toBe(-nameplateOverhang.paddingHorizontal);
  });
});
