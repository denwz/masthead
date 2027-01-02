import { jest } from "@jest/globals";

import type { Stock } from "./Stock";

const { readFileSync } = jest.requireActual<{ readFileSync(file: string, encoding: "utf8"): string }>("node:fs");

/** A stock that is at hand, for tests. */
export function stockOf<T>(all: T): Stock<T> {
  return { current: () => all, subscribe: () => () => undefined };
}

/** What a file in the app's assets holds. */
export function textOfAsset(name: string): string {
  return readFileSync(`assets/${name}`, "utf8");
}
