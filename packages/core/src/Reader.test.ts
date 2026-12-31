import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { type EditionBundle, parseEditionBundle } from "./Bundle.ts";
import { forReader, readerDate, retime } from "./Reader.ts";

function cutOffAt(cutoff: number): EditionBundle {
  const parsed = parseEditionBundle(
    JSON.parse(readFileSync(new URL("../fixtures/EditionBundle.json", import.meta.url), { encoding: "utf8" })),
  );
  assert.ok(parsed.ok);
  return { ...parsed.bundle, edition: { ...parsed.bundle.edition, cutoff } };
}

const sydney = { deliveryTime: "06:30", timezone: "Australia/Sydney" };
const london = { deliveryTime: "06:30", timezone: "Europe/London" };

describe("forReader", () => {
  it("dates the 18Z Edition Monday 21 December for a reader in Sydney, next delivered at 06:30 there", () => {
    const bundle = cutOffAt(Date.UTC(2026, 11, 20, 18, 5));
    const read = forReader(bundle, sydney, Date.UTC(2026, 11, 20, 19, 30));
    assert.equal(read.date, "2026-12-21");
    assert.equal(read.paper.timezone, "Australia/Sydney");
    assert.equal(read.edition.nextDelivery, Date.UTC(2026, 11, 21, 19, 30));
    assert.deepEqual(read.edition.frontPage, bundle.edition.frontPage);
  });

  it("dates a paper that stands in for an older one on the day of its cutoff, so the next one still comes", () => {
    const mondaysAndFridays = { ...london, days: [1, 5] as const };
    const read = forReader(cutOffAt(Date.UTC(2026, 11, 17, 12, 0)), mondaysAndFridays, Date.UTC(2026, 11, 14, 6, 30));
    assert.equal(read.date, "2026-12-17");
    assert.equal(read.edition.nextDelivery, Date.UTC(2026, 11, 18, 6, 30));
  });

  it("leaves the paper due later on the day a stand-in is printed", () => {
    const evenings = { deliveryTime: "18:00", timezone: "Europe/London", days: [1, 5] as const };
    const read = forReader(cutOffAt(Date.UTC(2026, 11, 18, 12, 0)), evenings, Date.UTC(2026, 11, 14, 18, 0));
    assert.equal(read.date, "2026-12-17");
    assert.equal(read.edition.nextDelivery, Date.UTC(2026, 11, 18, 18, 0));
  });

  it("dates the pool's 10Z print in New York on the New York day", () => {
    const newYork = { deliveryTime: "06:30", timezone: "America/New_York" };
    assert.equal(
      forReader(cutOffAt(Date.UTC(2026, 11, 21, 10, 5)), newYork, Date.UTC(2026, 11, 21, 11, 30)).date,
      "2026-12-21",
    );
  });
});

describe("retime", () => {
  it("keeps today's Edition and its date, and brings the next one at the new time", () => {
    const read = forReader(cutOffAt(Date.UTC(2026, 11, 21, 5, 5)), london, Date.UTC(2026, 11, 21, 6, 30));
    const later = retime(read, { deliveryTime: "07:15", timezone: "Europe/London" });
    assert.equal(later.date, "2026-12-21");
    assert.equal(later.edition.nextDelivery, Date.UTC(2026, 11, 22, 7, 15));
    assert.deepEqual({ ...later.edition, nextDelivery: 0 }, { ...read.edition, nextDelivery: 0 });
  });

  it("follows the phone to a new timezone for the next Edition only", () => {
    const read = forReader(cutOffAt(Date.UTC(2026, 11, 21, 5, 5)), london, Date.UTC(2026, 11, 21, 6, 30));
    const moved = retime(read, { deliveryTime: "06:30", timezone: "America/Los_Angeles" });
    assert.equal(moved.date, "2026-12-21");
    assert.equal(moved.paper.timezone, "America/Los_Angeles");
    assert.equal(moved.edition.nextDelivery, Date.UTC(2026, 11, 22, 14, 30));
  });
});

describe("readerDate", () => {
  it("is the local date of the delivery the cutoff comes with", () => {
    assert.equal(readerDate(sydney, Date.UTC(2026, 11, 20, 18, 5)), "2026-12-21");
    assert.equal(readerDate(london, Date.UTC(2026, 11, 21, 7, 5)), "2026-12-22");
  });
});
