import { describe, expect, it } from "@jest/globals";
import { dayEdition, nightEdition } from "@slowpaper/ui";

import appConfig from "../../app.json";

type SplashOptions = { backgroundColor: string; dark: { backgroundColor: string } };

function splashOptions(): SplashOptions {
  const entry = appConfig.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === "expo-splash-screen");
  if (!Array.isArray(entry)) {
    throw new Error("app.json does not configure expo-splash-screen.");
  }
  return entry[1] as SplashOptions;
}

describe("launch screen", () => {
  it("uses the day paper in light mode", () => {
    expect(splashOptions().backgroundColor).toBe(dayEdition.paper);
  });

  it("uses the night paper in dark mode", () => {
    expect(splashOptions().dark.backgroundColor).toBe(nightEdition.paper);
  });

  it("points the iOS launch screen at the paper colour set before expo-splash-screen runs", () => {
    const names = appConfig.expo.plugins.map((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin));
    expect(names.indexOf("./plugins/withPaperLaunchScreen")).toBeLessThan(names.indexOf("expo-splash-screen"));
  });
});
