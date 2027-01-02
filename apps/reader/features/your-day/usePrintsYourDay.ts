import { useSyncExternalStore } from "react";

import type { PhoneCalendar } from "./PhoneCalendar";
import type { YourDayStore } from "./YourDayStore";

/**
 * Whether the paper has a place for the reader's day: they turned it on, and iOS lets us read the calendar. iOS is asked
 * again each time the paper is drawn, because the answer can change while another screen is in front of it. React
 * Compiler would keep the first answer if the paper asked for it outside a hook.
 */
export function usePrintsYourDay({
  store,
  calendar,
}: {
  store: YourDayStore;
  calendar: PhoneCalendar | null;
}): boolean {
  return useSyncExternalStore(store.subscribe, () => store.current().isOn && calendar?.permission() === "allowed");
}
