import { describe, expect, it } from "@jest/globals";

import { countries, countriesNamed, countryOf, inSentence } from "./Countries";
import { regionOf } from "./Region";

const found = (typed: string): string[] => countriesNamed(typed).map(({ name }) => name);

describe("countries", () => {
  it("names every country once, in the order of its name", () => {
    expect(countries).toHaveLength(197);
    expect(new Set(countries.map(({ name }) => name)).size).toBe(197);
    const names = countries.map(({ name }) => name);
    expect([...names].sort((a, b) => a.localeCompare(b, "en-GB"))).toEqual(names);
  });

  it("finds one by the start of any word, and by other names and letters without marks", () => {
    expect(found("zea")).toEqual(["New Zealand"]);
    expect(found(" turkiye ")).toEqual(["Turkey"]);
    expect(found("Holl")).toEqual(["Netherlands"]);
    expect(found("usa")).toEqual(["United States"]);
    expect(found("cote")).toEqual(["Côte d’Ivoire"]);
    expect(found("the Netherlands")).toEqual(["Netherlands"]);
    expect(found("the UK")).toEqual(["Ukraine", "United Kingdom"]);
    expect(found("Saint Lucia")).toEqual(["St Lucia"]);
    expect(found("St")).toEqual(["St Kitts and Nevis", "St Lucia", "St Vincent and the Grenadines", "United States"]);
    expect(found("St.")).toEqual(found("st"));
    expect(found("sai")).toEqual(["St Kitts and Nevis", "St Lucia", "St Vincent and the Grenadines"]);
    expect(found("st. luc")).toEqual(["St Lucia"]);
    expect(found("Côte d'Iv")).toEqual(["Côte d’Ivoire"]);
    expect(found("atlantis")).toEqual([]);
  });

  it("puts an article before the names that need one", () => {
    expect(["NL", "TR"].map((code) => inSentence(countryOf(code)!))).toEqual(["the Netherlands", "Turkey"]);
    expect(countryOf("XX")).toBeUndefined();
  });
});

describe("regionOf", () => {
  it("reads the country of a locale, and a region the reader set apart from the language", () => {
    expect(regionOf("en_NL")).toBe("NL");
    expect(regionOf("zh-Hans_CN@calendar=gregorian")).toBe("CN");
    expect(regionOf("en_GB@calendar=iso8601;rg=trzzzz")).toBe("TR");
    expect(regionOf("nl-NL")).toBe("NL");
    expect(regionOf("tr")).toBeNull();
    expect(regionOf("es-419")).toBeNull();
  });
});
