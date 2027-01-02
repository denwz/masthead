import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { finishTapTiming, liftTapTiming, readTapTimings, startTapTiming } from "./TapTimer";

const mockFiles = new Map<string, string>();

jest.mock("expo-file-system", () => ({
  Paths: { cache: "caches" },
  File: class {
    private readonly path: string;
    constructor(directory: string, name: string) {
      this.path = `${directory}/${name}`;
    }
    get exists(): boolean {
      return mockFiles.has(this.path);
    }
    async text(): Promise<string> {
      return mockFiles.get(this.path) ?? "";
    }
    write(text: string): void {
      mockFiles.set(this.path, text);
    }
  },
}));

async function nextFrame(): Promise<void> {
  jest.runOnlyPendingTimers();
  await Promise.resolve();
  await Promise.resolve();
}

describe("the tap-to-article timer", () => {
  beforeEach(() => {
    mockFiles.clear();
    jest.useFakeTimers({ now: 0 });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("keeps how long the finger was down, and the time from its lifting to the Article view's first frame", async () => {
    startTapTiming(performance.now() - 8);
    jest.advanceTimersByTime(70);
    liftTapTiming(performance.now() - 5);
    jest.advanceTimersByTime(30);
    finishTapTiming();
    await nextFrame();

    const [timing] = await readTapTimings();
    expect(timing?.fingerMs).toBe(73);
    expect(timing?.openingMs).toBeGreaterThanOrEqual(35);
    expect(timing?.openingMs).toBeLessThan(55);
  });

  it("starts from the press when the touch's clock is not the app's", async () => {
    startTapTiming(-1_000_000);
    jest.advanceTimersByTime(60);
    liftTapTiming(-999_940);
    finishTapTiming();
    await nextFrame();

    expect((await readTapTimings())[0]?.fingerMs).toBe(60);
  });

  it("keeps nothing for an Article view opened without a tap", async () => {
    finishTapTiming();
    await nextFrame();
    expect(await readTapTimings()).toEqual([]);
  });

  it("keeps nothing for a press that did not open the story", async () => {
    startTapTiming(performance.now());
    jest.advanceTimersByTime(5_000);
    finishTapTiming();
    await nextFrame();
    expect(await readTapTimings()).toEqual([]);
  });

  it("keeps nothing when the finger that landed on a story was not the tap that opened one", async () => {
    startTapTiming(performance.now());
    finishTapTiming();
    await nextFrame();
    expect(await readTapTimings()).toEqual([]);
  });
});
