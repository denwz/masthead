import { File, Paths } from "expo-file-system";

/** The file that holds the reader's choice and the week set from it, so a test can stand in for it. */
export type MorningNotificationFile = {
  readSync: () => string | null;
  write: (text: string) => Promise<void>;
};

function notificationFile(): File {
  return new File(Paths.document, "morning-notification.json");
}

/** In Documents, beside the delivery time: kept on the phone and never sent (spec 011, item 9). */
export const morningNotificationFile: MorningNotificationFile = {
  readSync: () => {
    const file = notificationFile();
    return file.exists ? file.textSync() : null;
  },
  write: (text) => notificationFile().write(text),
};
