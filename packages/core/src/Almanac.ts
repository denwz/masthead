import { editionDate } from "./Bundle.ts";

/** One of the four moments the moon's month is told by. */
export type MoonPhase = "new" | "firstQuarter" | "full" | "lastQuarter";

/** The moon on a day: so many days after a phase, or before it when negative. */
export type MoonDay = { phase: MoonPhase; days: number };

/** The day in its year, from 1, and how many come after it. */
export type YearDay = { day: number; left: number };

const dayMs = 24 * 60 * 60 * 1000;
const phases: MoonPhase[] = ["new", "firstQuarter", "full", "lastQuarter"];
/** The mean length of the moon's month, in days, and the new moon of 6 January 2000 as a Julian day. */
const monthDays = 29.530588861;
const firstNewMoon = 2451550.09766;
const unixEpochJulianDay = 2440587.5;

function sine(degrees: number): number {
  return Math.sin((degrees * Math.PI) / 180);
}

/**
 * When a phase falls, `month` months after January 2000, with .25, .5 and .75 for the first quarter, the full moon
 * and the last quarter. These are the largest terms of chapter 49 of Jean Meeus, Astronomical Algorithms (2nd ed.):
 * right to within about ten minutes, where a mean month alone can be more than half a day out.
 */
function phaseInstant(month: number): number {
  const sun = 2.5534 + 29.1053567 * month;
  const moon = 201.5643 + 385.81693528 * month;
  const latitude = 160.7108 + 390.67050284 * month;
  const node = 124.7746 - 1.56375588 * month;
  const mean = firstNewMoon + monthDays * month;
  const isQuarter = month % 0.5 !== 0;
  const correction = isQuarter
    ? -0.62801 * sine(moon) +
      0.17172 * sine(sun) -
      0.01183 * sine(moon + sun) +
      0.00862 * sine(2 * moon) +
      0.00804 * sine(2 * latitude) +
      0.00454 * sine(moon - sun) +
      0.00204 * sine(2 * sun) -
      0.0018 * sine(moon - 2 * latitude) +
      (month % 1 === 0.25 ? 0.00306 : -0.00306)
    : -0.4072 * sine(moon) +
      0.17241 * sine(sun) +
      0.01608 * sine(2 * moon) +
      0.01039 * sine(2 * latitude) +
      0.00739 * sine(moon - sun) -
      0.00514 * sine(moon + sun) +
      0.00208 * sine(2 * sun);
  const julianDay = mean + correction - 0.00017 * sine(node);
  return (julianDay - unixEpochJulianDay) * dayMs;
}

function dayNumber(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / dayMs;
}

/**
 * The moon on a date "YYYY-MM-DD", from the phase nearest to it as days are counted in the timezone. It needs no
 * location: a phase is one moment for the whole earth, and only its date differs.
 */
export function moonOn(date: string, timezone: string): MoonDay {
  const today = dayNumber(date);
  const julianDay = today + unixEpochJulianDay + 0.5;
  const nearest = Math.round(((julianDay - firstNewMoon) / monthDays) * 4);
  const near = [nearest - 1, nearest, nearest + 1].map((quarter) => ({
    phase: phases[((quarter % 4) + 4) % 4] as MoonPhase,
    days: today - dayNumber(editionDate(phaseInstant(quarter / 4), timezone)),
  }));
  return near.reduce((best, moon) => (Math.abs(moon.days) < Math.abs(best.days) ? moon : best));
}

export function dayOfYear(date: string): YearDay {
  const year = Number(date.slice(0, 4));
  const day = dayNumber(date) - dayNumber(`${year}-01-01`) + 1;
  return { day, left: dayNumber(`${year}-12-31`) - dayNumber(date) };
}
