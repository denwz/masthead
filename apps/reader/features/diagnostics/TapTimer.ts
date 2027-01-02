import { File, Paths } from "expo-file-system";

import { diagnosticsEnabled } from "./Diagnostics";
import { addTiming, type TapTiming } from "./TapTimings";

/**
 * Tap-to-article timing for builds with diagnostics (spec 006, item 7): from the finger landing on a story, through
 * its lifting, to the first frame of the Article view. Kept on the phone; App Store builds record nothing.
 */

/** Within this, the touch's timestamp and performance.now() are taken to share a clock. */
const sameClockWindowMs = 500;
/** A press this old did not open the story on screen: the finger held, or the press became a scroll. */
const staleAfterMs = 2_000;

let pressedAt: number | null = null;
let liftedAt: number | null = null;

/** In the cache folder, which iOS leaves out of iCloud backups, so the timings never leave the phone. */
function timingsFile(): File {
  return new File(Paths.cache, "story-timings.json");
}

function isTiming(value: unknown): value is TapTiming {
  return (
    typeof value === "object" &&
    value !== null &&
    "fingerMs" in value &&
    typeof value.fingerMs === "number" &&
    "openingMs" in value &&
    typeof value.openingMs === "number"
  );
}

function timingsIn(text: string): TapTiming[] {
  const parsed: unknown = JSON.parse(text);
  return Array.isArray(parsed) ? parsed.filter(isTiming) : [];
}

async function record(timing: TapTiming): Promise<void> {
  try {
    const file = timingsFile();
    const kept = file.exists ? timingsIn(await file.text()) : [];
    file.write(JSON.stringify(addTiming(kept, timing)));
  } catch (cause) {
    console.error("A tap-to-article timing could not be kept", cause);
  }
}

/** A touch's own time, or the time now when its clock is not the app's. */
function timeOf(touchedAt: number): number {
  const now = performance.now();
  const delivery = now - touchedAt;
  return delivery >= 0 && delivery < sameClockWindowMs ? touchedAt : now;
}

/** The finger landed on a story; `touchedAt` is the touch's own timestamp. */
export function startTapTiming(touchedAt: number): void {
  if (diagnosticsEnabled) {
    pressedAt = timeOf(touchedAt);
    liftedAt = null;
  }
}

/** The finger lifted, which opens the story: what comes after is the app's own work. */
export function liftTapTiming(touchedAt: number): void {
  if (diagnosticsEnabled) {
    liftedAt = timeOf(touchedAt);
  }
}

/** The Article view came into focus: the timing ends on the next frame. */
export function finishTapTiming(): void {
  const landed = pressedAt;
  const lifted = liftedAt;
  pressedAt = null;
  liftedAt = null;
  if (landed === null || lifted === null || performance.now() - landed > staleAfterMs) {
    return;
  }
  requestAnimationFrame(() => {
    record({ fingerMs: lifted - landed, openingMs: performance.now() - lifted });
  });
}

/** The kept timings, oldest first. */
export async function readTapTimings(): Promise<TapTiming[]> {
  const file = timingsFile();
  return file.exists ? timingsIn(await file.text()) : [];
}
