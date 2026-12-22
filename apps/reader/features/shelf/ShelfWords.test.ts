import { describe, expect, it } from "@jest/globals";
import { starterPapers } from "@slowpaper/core";

import { shortDate } from "../edition/Words";
import { firstLaunch, shelfPageLabel } from "./ShelfWords";

const frontPage = {
  date: "2026-12-19",
  cutoff: null,
  lead: { headline: "Smallsat partnerships released", standfirst: null, source: "NASA", imageUrl: null },
  next: [],
};

describe("the shelf's words", () => {
  it("count the Starter Papers the shelf holds", () => {
    expect(starterPapers).toHaveLength(4);
    expect(firstLaunch.line.startsWith("Four papers")).toBe(true);
  });

  it("read a page as its name, its description and today's lead", () => {
    expect(
      shelfPageLabel(
        { name: "The Morning Brief", description: "In one paper.", current: false, frontPage },
        "2026-12-19",
      ),
    ).toBe("The Morning Brief. In one paper. Today: Smallsat partnerships released. NASA");
  });

  it("say which Paper is being read, and date a quiet Paper's lead", () => {
    expect(
      shelfPageLabel({ name: "The Culture Review", description: "Arts.", current: true, frontPage }, "2026-12-20"),
    ).toBe(
      `The Culture Review. You’re reading this one. Arts. ${shortDate("2026-12-19")}: Smallsat partnerships released. NASA`,
    );
  });

  it("read a page without a front page as its name and description", () => {
    expect(
      shelfPageLabel(
        { name: "The World Desk", description: "Governments.", current: false, frontPage: null },
        "2026-12-19",
      ),
    ).toBe("The World Desk. Governments.");
  });
});
