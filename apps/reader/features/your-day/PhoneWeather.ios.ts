import { slowpaperWeather } from "../../modules/slowpaper-weather";
import type { PhoneWeather } from "./PhoneWeather";

export type { PhoneWeather, WeatherAnswer } from "./PhoneWeather";

function weatherFrom(native: NonNullable<typeof slowpaperWeather>): PhoneWeather {
  return {
    permission: () => native.permission(),
    askPermission: () => native.askPermission(),
    forecast: (town) => native.forecast(town?.latitude ?? null, town?.longitude ?? null),
    findTown: async (words) => (await native.findTown(words)) ?? null,
  };
}

/** Null in a build that was made before the module was added. */
export const phoneWeather: PhoneWeather | null = slowpaperWeather === null ? null : weatherFrom(slowpaperWeather);
