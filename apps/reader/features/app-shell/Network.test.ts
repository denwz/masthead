import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { type Fetcher, fetchJson } from "../edition/EditionSource";

/** The phone's own answer, in place of the native module; everything above it is the real library. */
let mockIsConnected = true;
jest.mock("@react-native-community/netinfo/lib/commonjs/internal/nativeInterface", () => ({
  __esModule: true,
  default: {
    getCurrentState: async () => ({ type: "wifi", isConnected: mockIsConnected, details: {} }),
    eventEmitter: { addListener: () => ({ remove: () => undefined }) },
    configure: () => undefined,
  },
}));

const url = "https://cdn.example/editions/papers/shelf.json";
const unreachable: Fetcher = async () => {
  throw new TypeError("Network request failed");
};

describe("asking the phone whether it has a network", () => {
  const original = globalThis.fetch;

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    globalThis.fetch = original;
    jest.useRealTimers();
  });

  it("sends nothing to anyone, then or later (tenet 9)", async () => {
    const asked = jest.fn(async () => new Response(null, { status: 204 }));
    globalThis.fetch = asked as unknown as typeof fetch;
    expect((await fetchJson(url, unreachable)).kind).toBe("failed");
    await jest.advanceTimersByTimeAsync(10 * 60_000);
    expect(asked.mock.calls).toEqual([]);
  });

  it("still tells a phone without a network from a server that fails", async () => {
    jest.resetModules();
    mockIsConnected = false;
    const fresh = jest.requireActual<typeof import("../edition/EditionSource")>("../edition/EditionSource");
    expect((await fresh.fetchJson(url, unreachable)).kind).toBe("offline");
  });
});
