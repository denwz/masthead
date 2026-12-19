import { File, Paths } from "expo-file-system";

import { diagnosticsEnabled } from "./Diagnostics";
import { addTiming } from "./TapTimings";

/**
 * Tap-to-article timing for builds with diagnostics (spec 006, item 7): from the finger landing on a story to the
 * first frame of its Article view. Kept on the phone; App Store builds record nothing.
 */

/** Within this, the touch's timestamp and performance.now() are taken to share a clock. */
const sameClockWindowMs = 500;
/** A press this old did not open the story on screen: the finger held, or the press became a scroll. */
const staleAfterMs = 2_000;

let pressedAt: number | null = null;

/** In the cache folder, which iOS leaves out of iCloud backups, so the timings never leave the phone. */
function timingsFile(): File {
  return new File(Paths.cache, "tap-timings.json");
}

function timingsIn(text: string): number[] {
  const parsed: unknown = JSON.parse(text);
  return Array.isArray(parsed) ? parsed.filter((value): value is number => typeof value === "number") : [];
}

async function record(milliseconds: number): Promise<void> {
  try {
    const file = timingsFile();
    const kept = file.exists ? timingsIn(await file.text()) : [];
    file.write(JSON.stringify(addTiming(kept, milliseconds)));
  } catch (cause) {
    console.error("A tap-to-article timing could not be kept", cause);
  }
}

/** The finger landed on a story; `touchedAt` is the touch's own timestamp. */
export function startTapTiming(touchedAt: number): void {
  if (!diagnosticsEnabled) {
    return;
  }
  const now = performance.now();
  const delivery = now - touchedAt;
  pressedAt = delivery >= 0 && delivery < sameClockWindowMs ? touchedAt : now;
}

/** The Article view came into focus: the timing ends on the next frame. */
export function finishTapTiming(): void {
  const startedAt = pressedAt;
  pressedAt = null;
  if (startedAt === null || performance.now() - startedAt > staleAfterMs) {
    return;
  }
  requestAnimationFrame(() => {
    record(performance.now() - startedAt);
  });
}

/** The kept timings, oldest first. */
export async function readTapTimings(): Promise<number[]> {
  const file = timingsFile();
  return file.exists ? timingsIn(await file.text()) : [];
}
