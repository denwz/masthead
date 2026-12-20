import { File, Paths } from "expo-file-system";

/** The file that holds the reader's delivery time, so a test can stand in for it. */
export type DeliveryTimeFile = {
  /** Read at once, so the first fetch already asks for the reader's hour. */
  readSync: () => string | null;
  write: (text: string) => Promise<void>;
};

function timeFile(): File {
  return new File(Paths.document, "delivery-time.json");
}

/**
 * In Documents, beside the chosen Paper: kept on the phone and never sent as such (spec 010, tenet 9). The
 * hourly file the phone fetches hints at the hour, as ADR 0008 records.
 */
export const deliveryTimeFile: DeliveryTimeFile = {
  readSync: () => {
    const file = timeFile();
    return file.exists ? file.textSync() : null;
  },
  write: (text) => timeFile().write(text),
};
