import { describe, expect, it } from "@jest/globals";

import { languageOf, languages, languagesNamed } from "./Languages";
import { foundAt, hostOf, missingLines, problemOf, sourceDetail, stoppedFeed } from "./SiteWords";

describe("languages", () => {
  it("finds a language by its English name or its own, with or without the marks on its letters", () => {
    const names = (typed: string): string[] => languagesNamed(typed).map(({ name }) => name);
    expect(names("turk")).toEqual(["Turkish", "Turkmen"]);
    expect(names("türkçe")).toEqual(["Turkish"]);
    expect(names("turkce")).toEqual(["Turkish"]);
    expect(names("العربية")).toEqual(["Arabic"]);
    expect(names("Klingon")).toEqual([]);
    expect(names(" ")).toHaveLength(languages.length);
  });

  it("knows a language by the first part of its tag, and by the other tags in use", () => {
    expect(languageOf("pt-BR")?.name).toBe("Portuguese");
    expect(languageOf("NB")?.name).toBe("Norwegian");
    expect(languageOf("tlh")).toBeUndefined();
    expect(languageOf(null)).toBeUndefined();
  });

  it("holds each tag once", () => {
    expect(new Set(languages.map(({ tag }) => tag)).size).toBe(languages.length);
  });
});

describe("the words for a site", () => {
  it("names a site as its reader does", () => {
    expect(hostOf("https://www.nos.nl/nieuws")).toBe("nos.nl");
    expect(hostOf("https://feeds.nos.nl/rss")).toBe("feeds.nos.nl");
  });

  it("says where it was found and in which language, if that is known", () => {
    expect(foundAt("nos.nl", "nl-NL")).toBe("Found at nos.nl. In Dutch.");
    expect(foundAt("nos.nl", null)).toBe("Found at nos.nl. We don’t know its language.");
    expect(foundAt("vatican.example", "la")).toBe("Found at vatican.example. We don’t know its language.");
  });

  it("has words for each way of finding nothing, that name the site", () => {
    const kinds = ["none", "offline"] as const;
    const reasons = ["gone", "refused", "declined", "unusable", "unreachable"] as const;
    const answers = [...kinds.map((kind) => ({ kind })), ...reasons.map((kind) => ({ kind, reason: "not shown" }))];
    const said = answers.map((answer) => problemOf("nos.nl", answer));
    expect(new Set(said.map(({ title }) => title)).size).toBe(answers.length);
    expect(JSON.stringify(said)).not.toContain("not shown");
  });

  it("says since when a feed has been silent", () => {
    expect(stoppedFeed(Date.UTC(2023, 4, 17)).body).toContain("The newest one is from May 2023.");
  });

  it("says in the Section where a source comes from, and why it was missing", () => {
    expect(sourceDetail("https://bianet.org/rss", "tr", null)).toBe("From bianet.org, in Turkish.");
    expect(sourceDetail("https://bianet.org/rss", null, "noAnswer")).toBe(
      "From bianet.org. The last paper went without it: it gave no stories we could read in time.",
    );
  });

  it("names the missing sources at the end of the paper, those with the same reason together", () => {
    const missing = (name: string, why: "noAnswer" | "gone" | null) => ({ name, feed: { missing: why } });
    expect(missingLines([{ name: "Futurity" }, missing("NOS", null)])).toEqual([]);
    expect(missingLines([missing("Evrensel", "noAnswer")])).toEqual([
      "This paper went without Evrensel: it gave no stories we could read in time.",
    ]);
    expect(
      missingLines([missing("NOS", "noAnswer"), missing("Old News", "gone"), missing("Evrensel", "noAnswer")]),
    ).toEqual([
      "This paper went without NOS and Evrensel: they gave no stories we could read in time.",
      "Old News no longer has its stories at the address you gave.",
    ]);
  });
});
