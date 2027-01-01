import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  arrivals,
  arrivalsAhead,
  type DeliveryClock,
  deliveryAfter,
  deliveryOn,
  editionHour,
  hourStart,
  isQuarterHour,
  lastDelivery,
  nextDelivery,
  ownDelivery,
  readerHour,
  stepDeliveryTime,
  wallClock,
} from "./Delivery.ts";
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

  it("keeps a skipped time on its own day when the clocks skip midnight, west of UTC", () => {
    // Santiago skips from 00:00 to 01:00 on 6 September 2026, from UTC-4 to UTC-3: 00:15 comes out 01:15.
    const santiago = paper({ deliveryTime: "00:15", timezone: "America/Santiago" });
    assert.equal(deliveryOn(santiago, Date.UTC(2026, 8, 6, 12, 0)), Date.UTC(2026, 8, 6, 4, 15));
    assert.equal(deliveryAfter(santiago, "2026-09-05"), Date.UTC(2026, 8, 6, 4, 15));
    assert.equal(ownDelivery(santiago, Date.UTC(2026, 8, 6, 3, 20)), Date.UTC(2026, 8, 6, 4, 15));
  });

  it("takes the later of a time the clocks repeat", () => {
    const early = paper({ deliveryTime: "01:30", timezone: "Europe/London" });
    assert.equal(deliveryOn(early, Date.UTC(2027, 9, 31, 12, 0)), Date.UTC(2027, 9, 31, 1, 30));
  });

  it("rejects a delivery time that is not HH:MM", () => {
    assert.throws(() => deliveryOn(paper({ deliveryTime: "7" }), 0), /HH:MM/);
  });
});

function at(deliveryTime: string, timezone: string): { deliveryTime: string; timezone: string } {
  return { deliveryTime, timezone };
}

describe("readerHour", () => {
  it("is the UTC hour that starts one hour before the delivery, in Kolkata (UTC+5:30)", () => {
    const delivery = deliveryOn(at("06:30", "Asia/Kolkata"), Date.UTC(2026, 11, 21, 3, 0));
    assert.equal(delivery, Date.UTC(2026, 11, 21, 1, 0));
    assert.equal(readerHour(delivery), "2026-12-21T00");
  });

  it("works for a timezone on the quarter hour, Kathmandu (UTC+5:45)", () => {
    const delivery = deliveryOn(at("06:30", "Asia/Kathmandu"), Date.UTC(2026, 11, 21, 3, 0));
    assert.equal(readerHour(delivery), "2026-12-20T23");
  });

  it("is the 18Z Edition of the day before for 06:30 in Sydney (UTC+11)", () => {
    const delivery = deliveryOn(at("06:30", "Australia/Sydney"), Date.UTC(2026, 11, 20, 22, 0));
    assert.equal(delivery, Date.UTC(2026, 11, 20, 19, 30));
    assert.equal(readerHour(delivery), "2026-12-20T18");
  });

  it("is 10Z for 06:30 in New York, and 06Z for 07:15 in London", () => {
    assert.equal(readerHour(deliveryOn(at("06:30", "America/New_York"), Date.UTC(2026, 11, 21, 15))), "2026-12-21T10");
    assert.equal(readerHour(deliveryOn(at("07:15", "Europe/London"), Date.UTC(2026, 11, 22, 12))), "2026-12-22T06");
  });

  it("falls on the day before for a delivery just after midnight", () => {
    assert.equal(readerHour(deliveryOn(at("00:15", "Europe/London"), Date.UTC(2026, 11, 21, 12))), "2026-12-20T23");
  });

  it("follows the clocks on both sides of a daylight-saving change", () => {
    const london = at("06:30", "Europe/London");
    assert.equal(readerHour(deliveryOn(london, Date.UTC(2027, 2, 27, 12))), "2027-03-27T05");
    assert.equal(readerHour(deliveryOn(london, Date.UTC(2027, 2, 28, 12))), "2027-03-28T04");
  });
});

describe("lastDelivery", () => {
  it("is yesterday's delivery until today's time has come, then today's", () => {
    const london = at("07:00", "Europe/London");
    assert.equal(lastDelivery(london, Date.UTC(2026, 11, 21, 6, 45)), Date.UTC(2026, 11, 20, 7, 0));
    assert.equal(lastDelivery(london, Date.UTC(2026, 11, 21, 7, 0)), Date.UTC(2026, 11, 21, 7, 0));
  });

  it("uses the reader's local day", () => {
    // 01:30 on 21 December in Kolkata is still 20 December in UTC, and before the 06:30 delivery there.
    const kolkata = at("06:30", "Asia/Kolkata");
    assert.equal(lastDelivery(kolkata, Date.UTC(2026, 11, 20, 20, 0)), Date.UTC(2026, 11, 20, 1, 0));
  });
});

describe("ownDelivery", () => {
  it("is the first delivery time at or after the cutoff", () => {
    const london = at("06:30", "Europe/London");
    assert.equal(ownDelivery(london, Date.UTC(2026, 11, 21, 5, 5)), Date.UTC(2026, 11, 21, 6, 30));
    assert.equal(ownDelivery(london, Date.UTC(2026, 11, 21, 6, 30)), Date.UTC(2026, 11, 21, 6, 30));
    assert.equal(ownDelivery(london, Date.UTC(2026, 11, 21, 6, 31)), Date.UTC(2026, 11, 22, 6, 30));
  });
});

describe("deliveryAfter", () => {
  it("is the delivery time on the following local day", () => {
    assert.equal(deliveryAfter(at("06:30", "America/Los_Angeles"), "2026-12-21"), Date.UTC(2026, 11, 22, 14, 30));
  });

  it("rejects a date that is not YYYY-MM-DD", () => {
    assert.throws(() => deliveryAfter(at("06:30", "Europe/London"), "21 December"), /YYYY-MM-DD/);
  });
});

describe("arrivals", () => {
  it("starts tomorrow once today's Edition has been received, and runs a week", () => {
    assert.deepEqual(arrivals(london, { received: "2026-12-22", now: Date.UTC(2026, 11, 22, 8, 0) }), [
      "2026-12-23T06:30",
      "2026-12-24T06:30",
      "2026-12-25T06:30",
      "2026-12-26T06:30",
      "2026-12-27T06:30",
      "2026-12-28T06:30",
      "2026-12-29T06:30",
    ]);
  });

  it("starts today while the reader still has yesterday's and today's is to come", () => {
    const week = arrivals(london, { received: "2026-12-21", now: Date.UTC(2026, 11, 22, 5, 0) });
    assert.equal(week[0], "2026-12-22T06:30");
    assert.equal(week.length, arrivalsAhead);
  });

  it("never names today at a later time when today's Edition is already here", () => {
    const evening = at("18:00", "Europe/London");
    const week = arrivals(evening, { received: "2026-12-22", now: Date.UTC(2026, 11, 22, 10, 0) });
    assert.equal(week[0], "2026-12-23T18:00");
  });

  it("skips deliveries that have passed, when today's Edition is late or the last one is old", () => {
    const now = Date.UTC(2026, 11, 22, 8, 0);
    assert.equal(arrivals(london, { received: "2026-12-21", now })[0], "2026-12-23T06:30");
    assert.equal(arrivals(london, { received: "2025-01-01", now })[0], "2026-12-23T06:30");
    assert.equal(arrivals(london, { received: "2025-01-01", now }).length, arrivalsAhead);
  });

  it("starts at the next delivery when no Edition has been received", () => {
    assert.equal(arrivals(london, { received: null, now: Date.UTC(2026, 11, 22, 5, 0) })[0], "2026-12-22T06:30");
    assert.equal(arrivals(london, { received: null, now: Date.UTC(2026, 11, 22, 8, 0) })[0], "2026-12-23T06:30");
  });

  it("ends on the day it is told to, and holds nothing past it", () => {
    const now = Date.UTC(2026, 11, 22, 8, 0);
    assert.deepEqual(arrivals(london, { received: "2026-12-22", now, until: "2026-12-24" }), [
      "2026-12-23T06:30",
      "2026-12-24T06:30",
    ]);
    assert.deepEqual(arrivals(london, { received: "2026-12-22", now, until: "2026-12-22" }), []);
  });

  it("gives a time the clocks skip as the time the paper comes that day, one a day", () => {
    const santiago = at("00:15", "America/Santiago");
    assert.deepEqual(
      arrivals(santiago, { received: "2026-09-04", now: Date.UTC(2026, 8, 4, 12, 0), until: "2026-09-07" }),
      ["2026-09-05T00:15", "2026-09-06T01:15", "2026-09-07T00:15"],
    );
  });
});

describe("wallClock", () => {
  it("is the date and time a clock on the wall shows there", () => {
    const instant = Date.UTC(2026, 11, 22, 5, 5);
    assert.equal(wallClock(instant, "Europe/London"), "2026-12-22T05:05");
    assert.equal(wallClock(instant, "America/Los_Angeles"), "2026-12-21T21:05");
  });
});

describe("isQuarterHour", () => {
  it("accepts every quarter hour of the day and nothing else", () => {
    assert.equal(isQuarterHour("00:00"), true);
    assert.equal(isQuarterHour("07:15"), true);
    assert.equal(isQuarterHour("23:45"), true);
    assert.equal(isQuarterHour("07:10"), false);
    assert.equal(isQuarterHour("24:00"), false);
    assert.equal(isQuarterHour("7:15"), false);
  });
});

describe("editionHour and hourStart", () => {
  it("name the UTC hour of an instant and give back its start", () => {
    const hour = editionHour(Date.UTC(2026, 11, 20, 14, 41));
    assert.equal(hour, "2026-12-20T14");
    assert.equal(hourStart(hour), Date.UTC(2026, 11, 20, 14, 0));
  });

  it("rejects an hour that is not YYYY-MM-DDTHH", () => {
    assert.throws(() => hourStart("2026-12-20"), /YYYY-MM-DDTHH/);
    assert.throws(() => hourStart("2026-12-20T24"), /YYYY-MM-DDTHH/);
  });
});

describe("stepDeliveryTime", () => {
  it("moves a quarter hour either way, past midnight too", () => {
    assert.equal(stepDeliveryTime("06:30", 1), "06:45");
    assert.equal(stepDeliveryTime("06:00", -1), "05:45");
    assert.equal(stepDeliveryTime("23:45", 1), "00:00");
    assert.equal(stepDeliveryTime("00:00", -1), "23:45");
  });

  it("rejects a time that is not a quarter hour", () => {
    assert.throws(() => stepDeliveryTime("06:10", 1), /quarter hour/);
  });
});

describe("papers on the days the reader chose (spec 021, step 3)", () => {
  const monday = Date.UTC(2026, 11, 14, 6, 30);
  const day = 24 * 60 * 60 * 1000;
  const mondaysAndFridays: DeliveryClock = { deliveryTime: "06:30", timezone: "Europe/London", days: [1, 5] };

  it("bring the next one on the next of those days", () => {
    assert.equal(deliveryAfter(mondaysAndFridays, "2026-12-14"), monday + 4 * day);
    assert.equal(deliveryAfter(mondaysAndFridays, "2026-12-17"), monday + 4 * day);
    assert.equal(deliveryAfter(mondaysAndFridays, "2026-12-18"), monday + 7 * day);
  });

  it("keep the last one until then", () => {
    assert.equal(lastDelivery(mondaysAndFridays, monday), monday);
    assert.equal(lastDelivery(mondaysAndFridays, monday + 2 * day), monday);
    assert.equal(lastDelivery(mondaysAndFridays, monday + 4 * day - 1), monday);
    assert.equal(lastDelivery(mondaysAndFridays, monday + 4 * day), monday + 4 * day);
    assert.equal(lastDelivery(mondaysAndFridays, monday - 1), monday - 3 * day);
  });

  it("go by the day where the reader is", () => {
    const auckland: DeliveryClock = { deliveryTime: "06:30", timezone: "Pacific/Auckland", days: [1] };
    assert.equal(deliveryAfter(auckland, "2026-12-13"), Date.UTC(2026, 11, 13, 17, 30));
  });

  it("tell of arrivals on those days alone, a week ahead", () => {
    const from = { received: "2026-12-14", now: monday + 60 * 60 * 1000 };
    assert.deepEqual(arrivals(mondaysAndFridays, from), ["2026-12-18T06:30", "2026-12-21T06:30"]);
    assert.deepEqual(arrivals({ ...mondaysAndFridays, days: [1] }, from), ["2026-12-21T06:30"]);
  });

  it("need at least one day", () => {
    assert.throws(() => lastDelivery({ ...mondaysAndFridays, days: [] }, monday), /at least one day/);
  });
});
