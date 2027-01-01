import type { Forecast, Town } from "@slowpaper/core";
import { requireOptionalNativeModule } from "expo";

export type LocationPermission = "allowed" | "refused" | "notAsked";

type SlowpaperWeatherModule = {
  permission: () => LocationPermission;
  askPermission: () => Promise<LocationPermission>;
  /** For where the phone is without a place. */
  forecast: (latitude: number | null, longitude: number | null) => Promise<{ days: Forecast[]; sources: string }>;
  findTown: (words: string) => Promise<Town | null | undefined>;
};

export const slowpaperWeather = requireOptionalNativeModule<SlowpaperWeatherModule>("SlowpaperWeather");
