export type NotificationPermission = "allowed" | "refused" | "notAsked";

/** The phone's own notifications, so a test can stand in for them. */
export type PhoneNotifications = {
  permission: () => Promise<NotificationPermission>;
  /** Brings up the phone's question the first time; afterwards it answers without asking. */
  askPermission: () => Promise<NotificationPermission>;
  /** Sets one for a date and time on the phone's own clock, "YYYY-MM-DDTHH:MM", wherever the phone is then. */
  schedule: (arrival: string) => Promise<void>;
  /** The dates of those still to come, "YYYY-MM-DD". */
  scheduledDates: () => Promise<string[]>;
  cancelScheduled: () => Promise<void>;
  /** Takes the ones that have come out of Notification Center. */
  clearDelivered: () => Promise<void>;
  /** Takes all but the newest of them out. */
  clearOlder: () => Promise<void>;
  /** Tells of each tap on one while the app is running; the answer stops it. */
  onTap: (listener: () => void) => () => void;
};

/** Only iOS has the morning notification: not the web, and Android comes later (spec 011, out of scope). */
export const phoneNotifications: PhoneNotifications | null = null;
