import type { Town } from "@slowpaper/core";

import { withinHalfAMinute } from "./HalfAMinute";
import { type PhoneWeather, phoneWeather, type WeatherAnswer } from "./PhoneWeather";
import { type WeatherStore, weatherStore } from "./WeatherStore";

/** A forecast is good for so long: until then it isn't asked for again, and afterwards it isn't printed. */
const freshForMs = 60 * 60 * 1000;

/** The forecast for the paper: asked for as the app opens, and kept in memory only. */
export type WeatherDesk = {
  store: WeatherStore;
  /** Null where the phone has no way to the weather. */
  phone: PhoneWeather | null;
  /** The place the reader wants the weather for, "here" or a town; null when they don't, or may not be asked where. */
  wantedFor: () => string | null;
  /** The answer for the place it is wanted for, as long as it is good. */
  current: () => WeatherAnswer | null;
  /** Asks Apple, unless the answer is still fresh or on its way. It doesn't throw: without an answer there is no line. */
  ask: () => Promise<void>;
  subscribe: (listener: () => void) => () => void;
};

export function weatherDeskFrom(
  store: WeatherStore,
  phone: PhoneWeather | null,
  now: () => number = Date.now,
): WeatherDesk {
  let last: { town: Town | null; at: number; answer: WeatherAnswer } | undefined;
  let onItsWay: { town: Town | null; done: Promise<void> } | undefined;
  const listeners = new Set<() => void>();

  const wantedFor = (): string | null => {
    const { isOn, town } = store.current();
    if (!isOn || phone === null) {
      return null;
    }
    return town?.name ?? (phone.permission() === "allowed" ? "here" : null);
  };

  async function askFor(town: Town | null, phone: PhoneWeather): Promise<void> {
    try {
      const answer = await withinHalfAMinute(phone.forecast(town));
      if (town === store.current().town) {
        last = { town, at: now(), answer };
        listeners.forEach((listener) => listener());
      }
    } catch (cause) {
      console.error("There was no forecast", cause);
    } finally {
      if (onItsWay?.town === town) {
        onItsWay = undefined;
      }
    }
  }

  const current = (): WeatherAnswer | null =>
    last !== undefined && last.town === store.current().town && now() - last.at < freshForMs ? last.answer : null;

  function ask(): Promise<void> {
    const { town } = store.current();
    if (phone === null || wantedFor() === null || current() !== null) {
      return Promise.resolve();
    }
    if (onItsWay === undefined || onItsWay.town !== town) {
      onItsWay = { town, done: askFor(town, phone) };
    }
    return onItsWay.done;
  }
  store.subscribe(() => void ask());

  return {
    store,
    phone,
    wantedFor,
    current,
    ask,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const weatherDesk: WeatherDesk = weatherDeskFrom(weatherStore, phoneWeather);
