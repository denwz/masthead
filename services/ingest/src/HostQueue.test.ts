import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createHostQueue, type Clock } from "./HostQueue.ts";

function virtualClock(): Clock & { elapsed: () => number } {
  let now = 0;
  return {
    now: () => now,
    sleep: async (ms) => {
      now += ms;
    },
    elapsed: () => now,
  };
}

describe("host queue", () => {
  it("runs one request at a time per host, at least the gap apart", async () => {
    const clock = virtualClock();
    const queue = createHostQueue({ gapMs: 10_000, clock });
    const spans: { start: number; end: number }[] = [];
    const request = async (): Promise<void> => {
      const start = clock.now();
      await clock.sleep(1_500);
      spans.push({ start, end: clock.now() });
    };

    await Promise.all([
      queue.run("a.example", request),
      queue.run("a.example", request),
      queue.run("a.example", request),
    ]);

    assert.equal(spans.length, 3);
    for (let index = 1; index < spans.length; index += 1) {
      const previous = spans[index - 1];
      const current = spans[index];
      assert.ok(previous && current);
      assert.ok(current.start >= previous.end + 10_000, `request ${index} started too soon`);
    }
  });

  it("does not hold one host back for another", async () => {
    const clock = virtualClock();
    const queue = createHostQueue({ gapMs: 10_000, clock });
    const order: string[] = [];
    await Promise.all([
      queue.run("a.example", async () => {
        order.push("a1");
      }),
      queue.run("a.example", async () => {
        order.push("a2");
      }),
      queue.run("b.example", async () => {
        order.push("b1");
      }),
    ]);
    assert.ok(order.indexOf("b1") < order.indexOf("a2"));
  });

  it("keeps going after a request fails", async () => {
    const queue = createHostQueue({ gapMs: 10_000, clock: virtualClock() });
    const failing = queue.run("a.example", async () => {
      throw new Error("refused");
    });
    const next = queue.run("a.example", async () => "fetched");
    await assert.rejects(failing, /refused/);
    assert.equal(await next, "fetched");
  });
});
