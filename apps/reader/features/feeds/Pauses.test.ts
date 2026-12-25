import { describe, expect, it } from "@jest/globals";

import { oneAtATime } from "./Pauses";

describe("oneAtATime", () => {
  it("begins with one piece of work when the one before is done, also when that failed", async () => {
    const seen: string[] = [];
    const work = (name: string, fails = false) =>
      oneAtATime(async () => {
        seen.push(`${name} begins`);
        await new Promise((resolve) => setTimeout(resolve, 0));
        seen.push(`${name} ends`);
        if (fails) {
          throw new Error(name);
        }
        return name;
      });
    const all = await Promise.allSettled([work("a", true), work("b")]);
    expect(all).toMatchObject([{ status: "rejected" }, { status: "fulfilled", value: "b" }]);
    expect(seen).toEqual(["a begins", "a ends", "b begins", "b ends"]);
  });
});
