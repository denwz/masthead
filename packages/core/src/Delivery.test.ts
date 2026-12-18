import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { deliveryOn, nextDelivery } from "./Delivery.ts";
import { paper } from "./testing/Builders.ts";

const london = paper({ deliveryTime: "06:30", timezone: "Europe/London" });

describe("nextDelivery", () => {
  it("gives 06:30 BST on 28 March for an Edition cut off on 27 March 2027, when the clocks go forward", () => {
    const cutoff = Date.UTC(2027, 2, 27, 6, 0);
    assert.equal(nextDelivery(london, cutoff), Date.UTC(2027, 2, 28, 5, 30));
  });

  it("gives 06:30 GMT on 31 October for an Edition cut off on 30 October 2027, when the clocks go back", () => {
    const cutoff = Date.UTC(2027, 9, 30, 5, 0);
    assert.equal(nextDelivery(london, cutoff), Date.UTC(2027, 9, 31, 6, 30));
  });

  it("counts the Edition's own delivery from the cutoff, even when the cutoff is the delivery time", () => {
    const delivery = Date.UTC(2027, 0, 10, 6, 30);
    assert.equal(nextDelivery(london, delivery), Date.UTC(2027, 0, 11, 6, 30));
    assert.equal(nextDelivery(london, delivery + 1), Date.UTC(2027, 0, 12, 6, 30));
  });

  it("works in other time zones and across their changes", () => {
    const newYork = paper({ deliveryTime: "07:00", timezone: "America/New_York" });
    assert.equal(nextDelivery(newYork, Date.UTC(2027, 2, 13, 11, 0)), Date.UTC(2027, 2, 14, 11, 0));
  });

  it("moves a delivery time the clocks skip forward by the hour skipped", () => {
    const early = paper({ deliveryTime: "01:30", timezone: "Europe/London" });
    assert.equal(nextDelivery(early, Date.UTC(2027, 2, 27, 1, 0)), Date.UTC(2027, 2, 28, 1, 30));
  });

  it("rejects a delivery time that is not HH:MM", () => {
    assert.throws(() => nextDelivery(paper({ deliveryTime: "6.30am" }), 0), /HH:MM/);
    assert.throws(() => nextDelivery(paper({ deliveryTime: "24:00" }), 0), /HH:MM/);
  });
});

describe("deliveryOn", () => {
  it("gives the delivery time on the local day of the instant", () => {
    assert.equal(deliveryOn(london, Date.UTC(2027, 0, 10, 0, 1)), Date.UTC(2027, 0, 10, 6, 30));
    assert.equal(deliveryOn(london, Date.UTC(2027, 0, 10, 23, 59)), Date.UTC(2027, 0, 10, 6, 30));
  });

  it("uses the local day, not the UTC day", () => {
    // 00:30 BST on 1 June is still 31 May in UTC.
    assert.equal(deliveryOn(london, Date.UTC(2027, 4, 31, 23, 30)), Date.UTC(2027, 5, 1, 5, 30));
  });

  it("holds on the days the clocks change", () => {
    assert.equal(deliveryOn(london, Date.UTC(2027, 2, 28, 3, 0)), Date.UTC(2027, 2, 28, 5, 30));
    assert.equal(deliveryOn(london, Date.UTC(2027, 9, 31, 3, 0)), Date.UTC(2027, 9, 31, 6, 30));
  });

  it("moves a delivery time the clocks skip forward by the hour skipped", () => {
    const early = paper({ deliveryTime: "01:30", timezone: "Europe/London" });
    assert.equal(deliveryOn(early, Date.UTC(2027, 2, 28, 12, 0)), Date.UTC(2027, 2, 28, 1, 30));
  });

  it("rejects a delivery time that is not HH:MM", () => {
    assert.throws(() => deliveryOn(paper({ deliveryTime: "7" }), 0), /HH:MM/);
  });
});
