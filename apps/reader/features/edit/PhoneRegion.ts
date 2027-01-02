import { Settings } from "react-native";

import { regionOf } from "./Region";

/** The country of the phone's region setting, by its two-letter code, without asking; null when it isn't known. */
export function phoneRegion(): string | null {
  const locale: unknown = Settings.get("AppleLocale");
  return typeof locale === "string" ? regionOf(locale) : null;
}
