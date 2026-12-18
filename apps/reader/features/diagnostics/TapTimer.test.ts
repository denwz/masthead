import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { finishTapTiming, readTapTimings, startTapTiming } from "./TapTimer";

const mockFiles = new Map<string, string>();

jest.mock("expo-file-system", () => ({
  Paths: { document: "documents" },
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

  it("keeps the time from the touch to the frame after the Article view comes into focus", async () => {
    startTapTiming(performance.now() - 8);
    jest.advanceTimersByTime(70);
    finishTapTiming();
    await nextFrame();

    const [timing] = await readTapTimings();
    expect(timing).toBeGreaterThanOrEqual(78);
    expect(timing).toBeLessThan(100);
  });

  it("starts from the press when the touch's clock is not the app's", async () => {
    startTapTiming(-1_000_000);
    jest.advanceTimersByTime(60);
    finishTapTiming();
    await nextFrame();

    const [timing] = await readTapTimings();
    expect(timing).toBeGreaterThanOrEqual(60);
    expect(timing).toBeLessThan(100);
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
});
