import type { Forecast } from "@slowpaper/core";

/** Apple's own mark, its logo and the word, which its rules want beside every forecast (WeatherKit, "Attribution"). */
export const weatherMark = "\uF8FF Weather";
export const weatherMarkLabel = "Apple Weather, and its other sources";

const falling: Record<Forecast["falls"], string> = { rain: "Rain", snow: "Snow", rainOrSnow: "Rain or snow" };

/** "−4°", with a minus sign and not a hyphen. */
function degrees(value: number): string {
  return `${Math.round(value)}°`.replace("-", "−");
}

/** "4° to 9°. Rain is likely, 70%." */
export function weatherLine({ low, high, chance, falls }: Forecast): string {
  const [from, to] = [degrees(low), degrees(high)];
  const range = from === to ? from : `${from} to ${to}`;
  const tens = Math.round(chance * 10) * 10;
  if (tens === 0) {
    return `${range}. No rain expected.`;
  }
  const word = tens < 40 ? "unlikely" : tens < 70 ? "possible" : "likely";
  return `${range}. ${falling[falls]} is ${word}, ${tens}%.`;
}

/** As long as most lines are, to keep that much room free. */
export const usualLine = weatherLine({ date: "", low: 10, high: 19, chance: 0.7, falls: "rain" });

export const sourcesOffline = "You’re offline, so Apple’s page about its sources can’t be opened.";
export const sourcesFailed = "Apple’s page about its sources couldn’t be opened. Try again.";

export const weatherSwitch = { label: "Show the weather", on: "On", off: "Off" };

/** Before iOS asks. */
export const beforeAskingWhere =
  "iOS will ask for your location. About where you are is enough. Only Apple gets it, to make the forecast.";
/** It was on, but iOS has to ask again: after "Allow Once", or on a new phone. */
export const placeForgotten =
  "iOS doesn’t let Slowpaper see where you are any more. Turn this on and it asks again. “Allow Once” lasts only until you leave the app.";
export const weatherHere = "For where you are.";

export function weatherIn(town: string): string {
  return `For ${town}.`;
}

export const placeRefused =
  "Slowpaper may not see where you are, so your paper is printed without the weather. Choose a town, or change that in Settings.";
/** When a town is chosen already: that one stays. */
export const locationRefused = "Slowpaper may not see where you are. You can change that in Settings.";
export const askingWhereFailed = "iOS could not ask for your location. Try again in a moment.";
export const chooseTown = "Choose a town";
export const useLocation = "Use my location";
export const townField = "Town";
export const whoFinds = "Apple’s maps look it up.";
export const findTown = "Find this town";
export const findingTown = "Looking for it…";
export const townNotFound = "No place was found by that name.";
export const townFailed = "The town couldn’t be looked up. Check that you’re online, then try again.";
