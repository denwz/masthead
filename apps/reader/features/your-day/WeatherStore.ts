import { parseWeather, type Weather, weatherOff, weatherVersion } from "@slowpaper/core";

import type { DocumentFile } from "../app-shell/DocumentFile";
import { type KeptStore, keptStoreFrom, type Log } from "../app-shell/KeptStore";
import { weatherFile } from "./WeatherFile";

/** Whether the paper prints the weather, and the town if the reader chose one. Where the phone is, is not kept. */
export type WeatherStore = KeptStore<Weather>;

export function weatherStoreFrom(file: DocumentFile, log?: Log): WeatherStore {
  const parse = (json: unknown): { ok: true; value: Weather } | { ok: false; reason: string } => {
    const parsed = parseWeather(json);
    return parsed.ok ? { ok: true, value: parsed.weather } : parsed;
  };
  return keptStoreFrom(file, { name: "The weather", version: weatherVersion, empty: weatherOff, parse }, log);
}

export const weatherStore: WeatherStore = weatherStoreFrom(weatherFile);
