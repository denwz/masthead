import type { Forecast, Town } from "@slowpaper/core";

import type { LocationPermission } from "../../modules/slowpaper-weather";

/** The coming days where the phone is or in a town, and the page with who made the forecast, which Apple wants linked. */
export type WeatherAnswer = { days: Forecast[]; sources: string };

/** The phone's way to Apple's weather, so a test can stand in for it. */
export type PhoneWeather = {
  permission: () => LocationPermission;
  /** Brings up iOS's question the first time; afterwards it answers without asking. */
  askPermission: () => Promise<LocationPermission>;
  /** For where the phone is without a town. */
  forecast: (town: Town | null) => Promise<WeatherAnswer>;
  /** The first place the phone's maps know by these words. */
  findTown: (words: string) => Promise<Town | null>;
};

/** Only iOS has the weather (docs/specs/021-your-whole-morning.md, step 4). */
export const phoneWeather: PhoneWeather | null = null;
