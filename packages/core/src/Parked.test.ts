import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  keepLink,
  linksPrintedOn,
  mostParkedPrinted,
  nothingParked,
  park,
  type Parked,
  parkedAddress,
  parkedVersion,
  parseParked,
  parseSharedPage,
  pastLinks,
  printParked,
  printWaiting,
  takeOutLink,
  titleLink,
  waitingLinks,
} from "./Parked.ts";
import { hour, start } from "./testing/Builders.ts";

function parkedWith(count: number): Parked {
  return Array.from({ length: count }, (_, index) => index + 1).reduce(
    (parked, day) =>
      park(parked, { url: `https://www.site${day}.example/story`, title: `Story ${day}`, at: start + day * hour }),
    nothingParked,
  );
}

function titles(links: { title: string | null }[]): (string | null)[] {
  return links.map(({ title }) => title);
}

const story1 = "https://www.site1.example/story";

describe("an address the reader parks", () => {
  it("is taken as it stands, with or without https, and out of the words around it", () => {
    assert.equal(parkedAddress(" https://example.com/a?b=1#part "), "https://example.com/a?b=1#part");
    assert.equal(parkedAddress("nos.nl/artikel/1"), "https://nos.nl/artikel/1");
    assert.equal(parkedAddress("medium.example/@name/post"), "https://medium.example/@name/post");
    assert.equal(parkedAddress("Worth a read: https://example.com/a. Tell me!"), "https://example.com/a");
    assert.equal(parkedAddress("(http://example.com/a)"), "http://example.com/a");
    assert.equal(parkedAddress("https://example.com/a\nhttps://example.com/a"), "https://example.com/a");
    assert.equal(
      parkedAddress("https://en.wikipedia.org/wiki/Mercury_(planet)"),
      "https://en.wikipedia.org/wiki/Mercury_(planet)",
    );
  });

  it("is refused when it is not a web page", () => {
    for (const text of [
      "",
      "hello",
      "two words.nl",
      "folder/file.txt",
      "nos[.nl",
      "mailto:me@example.com",
      "https://",
      "https://a.example/story and https://a.example/unsubscribe",
      `https://a.nl/${"a".repeat(2_100)}`,
    ]) {
      assert.equal(parkedAddress(text), null, text);
    }
  });
});

describe("parking", () => {
  it("keeps the address, the title on one line, the site and when", () => {
    const { links } = park(nothingParked, { url: story1, title: "  A\n story ", at: start });
    assert.deepEqual(links, [
      {
        url: story1,
        title: "A story",
        summary: null,
        needsTitle: false,
        site: "site1.example",
        parkedAt: start,
        printedOn: null,
        isKept: false,
      },
    ]);
  });

  it("asks for a title when none came with it, and cuts one that would fill the screen", () => {
    assert.equal(park(nothingParked, { url: story1, title: " ", at: start }).links[0]?.needsTitle, true);
    const long = park(nothingParked, { url: story1, title: "🌙".repeat(400), at: start }).links[0]?.title;
    assert.equal(long, `${"🌙".repeat(200)}…`);
    const words = park(nothingParked, { url: story1, title: "word ".repeat(60), at: start }).links[0]?.title;
    assert.equal(words, `${"word ".repeat(40).trimEnd()}…`);
  });

  it("holds a page once, whatever counts its clicks", () => {
    const once = park(nothingParked, { url: story1, title: null, at: start });
    const twice = park(once, { url: `${story1}?utm_source=mail#top`, title: "A story", at: start + hour });
    assert.equal(twice.links.length, 1);
    assert.deepEqual(twice.links[0], { ...once.links[0], title: "A story", needsTitle: false });
    assert.deepEqual(park(twice, { url: story1, title: null, at: start + hour }), twice);
  });

  it("prints a page again that is parked again after it was printed", () => {
    const printed = printParked(parkedWith(1), { date: "2026-12-14" });
    assert.deepEqual(waitingLinks(printed), []);
    assert.deepEqual(titles(waitingLinks(park(printed, { url: story1, title: null, at: start }))), ["Story 1"]);
  });
});

describe("a title that was read later", () => {
  const untitled = park(nothingParked, { url: story1, title: null, at: start });

  it("comes with the site the address led to", () => {
    const [link] = titleLink(untitled, story1, { title: "Found", summary: null, site: "real.example" }).links;
    assert.deepEqual([link?.title, link?.site, link?.needsTitle], ["Found", "real.example", false]);
  });

  it("may be missing from a page that still says where the address led to, and what it is about", () => {
    const [link] = titleLink(untitled, story1, { title: null, summary: "About it.", site: "real.example" }).links;
    assert.deepEqual([link?.title, link?.summary, link?.site], [null, "About it.", "real.example"]);
  });

  it("leaves a title and summary that came meanwhile, also when it found none", () => {
    const known = titleLink(untitled, story1, { title: "First", summary: "Known.", site: "real.example" });
    for (const found of [null, { title: "Second", summary: "Other.", site: "real.example" }]) {
      assert.deepEqual(titleLink(known, story1, found), known);
    }
  });

  it("comes with the publisher's line about the page, unless that repeats the title", () => {
    const summaryOf = (summary: string): string | null | undefined =>
      titleLink(untitled, story1, { title: "Found", summary, site: "real.example" }).links[0]?.summary;
    assert.equal(summaryOf(" Who found\n it, and where. "), "Who found it, and where.");
    assert.equal(summaryOf("Found"), null);
    assert.equal(summaryOf(" "), null);
    assert.equal(summaryOf(`${"word ".repeat(60)}`), `${"word ".repeat(40).trimEnd()}…`);
    assert.equal(summaryOf("a".repeat(300)), `${"a".repeat(200)}…`);
  });

  it("is not looked for again when the page had none", () => {
    const [link] = titleLink(untitled, story1, null).links;
    assert.deepEqual([link?.title, link?.site, link?.needsTitle], [null, "site1.example", false]);
  });

  it("changes nothing of another page", () => {
    assert.deepEqual(titleLink(untitled, "https://other.example/", null), untitled);
  });
});

describe("printing what is parked", () => {
  it("prints the ten oldest and leaves the rest for the next paper", () => {
    const first = printParked(parkedWith(12), { date: "2026-12-14" });
    assert.equal(mostParkedPrinted, 10);
    assert.deepEqual(titles(linksPrintedOn(first, "2026-12-14")), titles(parkedWith(10).links));
    assert.deepEqual(titles(waitingLinks(first)), ["Story 11", "Story 12"]);
    const second = printParked(first, { date: "2026-12-15" });
    assert.deepEqual(titles(linksPrintedOn(second, "2026-12-15")), ["Story 11", "Story 12"]);
    assert.deepEqual(titles(linksPrintedOn(second, "2026-12-14")), titles(parkedWith(10).links));
  });

  it("never adds to a paper that was already opened, or to an older one", () => {
    const opened = printParked(nothingParked, { date: "2026-12-14" });
    const later = park(opened, { url: story1, title: "Later", at: start });
    assert.equal(printParked(later, { date: "2026-12-14" }), later);
    assert.equal(printParked(later, { date: "2026-12-13" }), later);
    assert.deepEqual(titles(linksPrintedOn(printParked(later, { date: "2026-12-15" }), "2026-12-15")), ["Later"]);
  });

  it("holds ten in all in the papers of one day, so that no pile grows", () => {
    const morning = printParked(parkedWith(8), { date: "2026-12-14" });
    const more = [1, 2, 3].reduce(
      (parked, n) => park(parked, { url: `https://example.org/later${n}`, title: `Later ${n}`, at: 20 + n }),
      morning,
    );
    const noon = printWaiting(more, { date: "2026-12-14" });
    assert.equal(linksPrintedOn(noon, "2026-12-14").length, 10);
    assert.deepEqual(titles(waitingLinks(noon)), ["Later 3"]);
    assert.deepEqual(titles(waitingLinks(printWaiting(noon, { date: "2026-12-14" }))), ["Later 3"]);
  });

  it("adds what waits to a second paper of the day, when the reader asks for one", () => {
    const first = printParked(parkedWith(1), { date: "2026-12-14" });
    const more = park(first, { url: "https://example.org/later", title: "Later", at: 9 });
    const second = printWaiting(more, { date: "2026-12-14" });
    assert.equal(linksPrintedOn(second, "2026-12-14").length, 2);
    assert.deepEqual(waitingLinks(second), []);
    assert.equal(second.lastPrinted, "2026-12-14");
  });

  it("counts a paper printed before the day's own one with that day, and leaves the due one what waits", () => {
    const yesterdays = printParked(parkedWith(10), { date: "2026-12-14" });
    const waiting = park(yesterdays, { url: "https://example.org/morning", title: "Morning", at: 20 });
    const early = { date: "2026-12-14", printedOn: "2026-12-15" };
    const printed = printWaiting(waiting, early);
    assert.deepEqual(titles(linksPrintedOn(printed, "2026-12-15")), ["Morning"]);
    assert.equal(linksPrintedOn(printed, "2026-12-14").length, 10);
    const later = park(printed, { url: "https://example.org/noon", title: "Noon", at: 21 });
    assert.equal(printParked(later, early), later);
    const due = printParked(later, { date: "2026-12-15" });
    assert.deepEqual(titles(linksPrintedOn(due, "2026-12-15")), ["Morning", "Noon"]);
  });

  it("never opens a paper of today again for what waits, after an older one was printed", () => {
    const today = printParked(nothingParked, { date: "2026-12-15" });
    const other = printWaiting(today, { date: "2026-12-14", printedOn: "2026-12-15" });
    assert.equal(other.lastPrinted, "2026-12-15");
  });

  it("prints a kept page once more, and in today's paper it stays", () => {
    const today = printParked(parkedWith(2), { date: "2026-12-14" });
    const kept = keepLink(today, story1, true);
    assert.deepEqual(titles(linksPrintedOn(kept, "2026-12-14")), ["Story 1", "Story 2"]);
    assert.deepEqual(titles(waitingLinks(kept)), ["Story 1"]);
    assert.deepEqual(waitingLinks(keepLink(kept, story1, false)), []);
    const tomorrow = printParked(kept, { date: "2026-12-15" });
    assert.deepEqual(titles(linksPrintedOn(tomorrow, "2026-12-15")), ["Story 1"]);
    assert.deepEqual(waitingLinks(tomorrow), []);
  });

  it("holds what was printed for thirty days", () => {
    const printed = printParked(parkedWith(1), { date: "2026-12-14" });
    assert.equal(printParked(printed, { date: "2027-01-13" }).links.length, 1);
    assert.equal(printParked(printed, { date: "2027-01-14" }).links.length, 0);
    assert.equal(printParked(keepLink(printed, story1, true), { date: "2027-02-14" }).links.length, 1);
  });

  it("lists what was printed before, the newest paper first, without what waits", () => {
    const first = printParked(parkedWith(2), { date: "2026-12-14" });
    const more = park(first, { url: "https://new.example/", title: "New", at: start + 40 * hour });
    const second = keepLink(printParked(more, { date: "2026-12-15" }), story1, true);
    assert.deepEqual(titles(pastLinks(second)), ["New", "Story 2"]);
  });
});

describe("taking a page out", () => {
  it("forgets one that waits, and leaves one that was printed in its paper", () => {
    assert.deepEqual(takeOutLink(parkedWith(1), story1).links, []);
    const kept = keepLink(printParked(parkedWith(1), { date: "2026-12-14" }), story1, true);
    const out = takeOutLink(kept, story1);
    assert.deepEqual(waitingLinks(out), []);
    assert.deepEqual(titles(linksPrintedOn(out, "2026-12-14")), ["Story 1"]);
  });
});

describe("what the phone keeps of it", () => {
  it("reads back as it was written", () => {
    const parked = keepLink(printParked(parkedWith(2), { date: "2026-12-14" }), story1, true);
    const json: unknown = JSON.parse(JSON.stringify({ version: parkedVersion, ...parked }));
    assert.deepEqual(parseParked(json), { ok: true, parked });
  });

  it("is refused with a reason when it is something else", () => {
    const good = { version: parkedVersion, ...parkedWith(1) };
    for (const [json, reason] of [
      [null, /is not an object/],
      [{ ...good, version: 2 }, /version/],
      [{ ...good, links: {} }, /is not a list/],
      [{ ...good, links: [{ ...good.links[0], url: "javascript:alert(1)" }] }, /not a web address/],
      [{ ...good, links: [{ ...good.links[0], isKept: "yes" }] }, /true or false/],
    ] as const) {
      const parsed = parseParked(json);
      assert.ok(!parsed.ok);
      assert.match(parsed.reason, reason);
    }
  });
});

describe("a page that was shared", () => {
  const shared = { url: story1, title: "Story 1", summary: "What happened.", at: start };

  it("is parked with what came with it, and isn't opened for its title", () => {
    const [link] = park(nothingParked, shared).links;
    assert.deepEqual([link?.title, link?.summary, link?.needsTitle], ["Story 1", "What happened.", false]);
  });

  it("completes the same page that was pasted before, and changes nothing that is known", () => {
    const [completed] = park(park(nothingParked, { url: story1, title: null, at: start }), shared).links;
    assert.deepEqual([completed?.title, completed?.summary], ["Story 1", "What happened."]);
    const [known] = park(park(nothingParked, shared), { ...shared, title: "Other", summary: "Other." }).links;
    assert.deepEqual([known?.title, known?.summary], ["Story 1", "What happened."]);
  });

  it("is read from what the share button wrote, and refused with a reason when it is something else", () => {
    assert.deepEqual(parseSharedPage(shared), { ok: true, page: shared });
    const bare = { ...shared, title: null, summary: null };
    assert.deepEqual(parseSharedPage(bare), { ok: true, page: bare });
    for (const [json, reason] of [
      ["", /is not an object/],
      [{ ...shared, url: "file:///etc/hosts" }, /not a web address/],
      [{ ...shared, title: 3 }, /shared.title/],
    ] as const) {
      const parsed = parseSharedPage(json);
      assert.ok(!parsed.ok);
      assert.match(parsed.reason, reason);
    }
  });
});
