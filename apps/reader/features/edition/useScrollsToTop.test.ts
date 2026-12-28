import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";

import { backInFrontMs, useScrollsToTop } from "./useScrollsToTop";

let mockIsInFront = true;
jest.mock("../app-shell/Router", () => ({ useIsFocused: () => mockIsInFront }));

describe("useScrollsToTop", () => {
  afterEach(() => {
    jest.useRealTimers();
    mockIsInFront = true;
  });

  it("lets the status bar send the paper to its top as soon as it opens", async () => {
    const { result } = await renderHook(useScrollsToTop);
    expect(result.current).toBe(true);
  });

  it("waits a moment after a story closes, because the tap that closed it can still arrive", async () => {
    jest.useFakeTimers();
    const seen: boolean[] = [];
    const { rerender } = await renderHook(() => seen.push(useScrollsToTop()));
    mockIsInFront = false;
    await rerender(undefined);
    expect(seen.at(-1)).toBe(false);
    seen.length = 0;
    mockIsInFront = true;
    await rerender(undefined);
    await act(async () => jest.advanceTimersByTime(backInFrontMs - 1));
    expect(seen).not.toContain(true);
    await act(async () => jest.advanceTimersByTime(1));
    expect(seen.at(-1)).toBe(true);
  });
});
