import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { nextAttemptAfterFailure, retryAfter } from "./Backoff.ts";

const now = new Date("2026-12-13T08:00:00Z");
const hours = (count: number): Date => new Date(now.getTime() + count * 60 * 60 * 1000);

describe("retryAfter", () => {
  it("reads a delay in seconds", () => {
    assert.deepEqual(retryAfter("120", now), new Date("2026-12-13T08:02:00Z"));
  });

  it("reads an HTTP date", () => {
    assert.deepEqual(retryAfter("Sun, 13 Dec 2026 09:30:00 GMT", now), new Date("2026-12-13T09:30:00Z"));
  });

  it("ignores a missing, unreadable or past value", () => {
    assert.equal(retryAfter(null, now), null);
    assert.equal(retryAfter("soon", now), null);
    assert.equal(retryAfter("Sun, 13 Dec 2026 07:00:00 GMT", now), null);
  });

  it("caps an unreasonable delay at a day", () => {
    assert.deepEqual(retryAfter(String(7 * 24 * 60 * 60), now), hours(24));
  });
});

describe("nextAttemptAfterFailure", () => {
  it("tries again on the next pass after a first failure", () => {
    assert.equal(nextAttemptAfterFailure(1, now, true), null);
    assert.equal(nextAttemptAfterFailure(1, now, false), null);
  });

  it("doubles the wait after each further failure, up to a day", () => {
    assert.deepEqual(
      [2, 3, 4, 5, 6, 12].map((failures) => nextAttemptAfterFailure(failures, now, true)),
      [hours(2), hours(4), hours(8), hours(16), hours(24), hours(24)],
    );
  });

  it("stops doubling in time for the pass three hours on when the server never answered", () => {
    assert.deepEqual(
      [2, 3, 4, 12].map((failures) => nextAttemptAfterFailure(failures, now, false)),
      [hours(2), hours(2.5), hours(2.5), hours(2.5)],
    );
  });
});
