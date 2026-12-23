import { expect, it } from "@jest/globals";

it("fails on purpose, to prove that a red check stops automatic merging", () => {
  expect("red").toBe("green");
});
