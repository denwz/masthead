import { checked, fail, flag, number, objectAt, text } from "./Parse.ts";

/** A place the reader typed, as the phone's maps found it. */
export type Town = { name: string; latitude: number; longitude: number };

/** What the reader set for the weather (docs/specs/021-your-whole-morning.md, step 4). Without a town it is for where the phone is. */
export type Weather = { isOn: boolean; town: Town | null };

export const weatherOff: Weather = { isOn: false, town: null };
export const weatherVersion = 1;

/** The weather of one day, "YYYY-MM-DD": degrees in the phone's own unit, and the chance that something falls, 0 to 1. */
export type Forecast = {
  date: string;
  low: number;
  high: number;
  chance: number;
  falls: "rain" | "snow" | "rainOrSnow";
};

export type ParsedWeather = { ok: true; weather: Weather } | { ok: false; reason: string };

/** What the phone keeps of the reader's choice, checked. */
export function parseWeather(json: unknown): ParsedWeather {
  const result = checked((): Weather => {
    const fields = objectAt(json, "weather");
    if (fields.version !== weatherVersion) {
      return fail("weather.version", `is not ${weatherVersion}`);
    }
    const isOn = flag(fields, "isOn", "weather");
    if (fields.town === null) {
      return { isOn, town: null };
    }
    const town = objectAt(fields.town, "weather.town");
    return {
      isOn,
      town: {
        name: text(town, "name", "weather.town"),
        latitude: number(town, "latitude", "weather.town"),
        longitude: number(town, "longitude", "weather.town"),
      },
    };
  });
  return result.ok ? { ok: true, weather: result.value } : result;
}
