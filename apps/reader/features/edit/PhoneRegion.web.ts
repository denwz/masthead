import { regionOf } from "./Region";

/** The country of the browser's language, such as "nl-NL"; null when it names none. */
export function phoneRegion(): string | null {
  return regionOf(navigator.language);
}
