import { describe, expect, it } from "@jest/globals";
import { wordSearchSize } from "@slowpaper/core";

import { textOfAsset } from "../back-page/StockFixture";
import { listsFrom } from "./HeadlineWords";

const { canHide, neverByChance } = listsFrom(textOfAsset("headline-words-en.txt"));

describe("the words a word search may hide", () => {
  it("are small letters of a length that fits", () => {
    expect(canHide.size).toBeGreaterThan(5000);
    expect([...canHide].filter((word) => !/^[a-z]{4,}$/.test(word) || word.length > wordSearchSize)).toEqual([]);
  });

  it("hold none of what may not stand in the squares by chance", () => {
    expect(neverByChance.length).toBeGreaterThan(40);
    expect(neverByChance.filter((never) => !/^[a-z]{3,}$/.test(never))).toEqual([]);
    expect([...canHide].filter((word) => neverByChance.some((never) => word.includes(never)))).toEqual([]);
  });

  it("are not about war, crime, death or illness", () => {
    const grim = /attack|blood|cancer|crash|crim|deadl|death|disease|kill|murder|prison|victim|weapon|wound|^wars?$/;
    expect([...canHide].filter((word) => grim.test(word))).toEqual([]);
  });
});
