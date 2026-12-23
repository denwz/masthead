import { requireOptionalNativeModule } from "expo";

/** A date and time on the phone's own clock. */
export type Arrival = { year: number; month: number; day: number; hour: number; minute: number };

type SlowpaperNotificationsModule = {
  schedule: (identifier: string, line: string, arrival: Arrival) => Promise<void>;
};

const native = requireOptionalNativeModule<SlowpaperNotificationsModule>("SlowpaperNotifications");

/**
 * Sets one silent notification of one line for that time on the phone's clock, in whatever timezone the phone
 * is then. expo-notifications keeps the timezone of the moment it was set in (spec 011, Travel).
 */
export async function scheduleArrival(identifier: string, line: string, arrival: Arrival): Promise<void> {
  if (native === null) {
    throw new Error("This build has no SlowpaperNotifications module; rebuild the app after adding it.");
  }
  await native.schedule(identifier, line, arrival);
}
