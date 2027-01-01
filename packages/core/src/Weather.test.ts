import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseWeather, weatherOff, weatherVersion } from "./Weather.ts";

describe("what the phone keeps of the weather (spec 021, step 4)", () => {
  const town = { name: "Utrecht, Netherlands", latitude: 52.09, longitude: 5.12 };

  it("is read back as it was kept, with a town and without", () => {
    for (const weather of [weatherOff, { isOn: true, town }]) {
      assert.deepEqual(parseWeather({ version: weatherVersion, ...weather }), { ok: true, weather });
    }
  });

  it("says what is wrong with anything else", () => {
    const good = { version: weatherVersion, isOn: true, town };
    for (const [json, reason] of [
      [null, "weather is not an object"],
      [{ ...good, version: 2 }, "weather.version is not 1"],
      [{ ...good, isOn: "yes" }, "weather.isOn is not true or false"],
      [{ version: weatherVersion, isOn: true }, "weather.town is not an object"],
      [{ ...good, town: { ...town, name: "" } }, "weather.town.name is not text"],
      [{ ...good, town: { ...town, latitude: "52" } }, "weather.town.latitude is not a number"],
    ] as const) {
      assert.deepEqual(parseWeather(json), { ok: false, reason });
    }
  });
});
