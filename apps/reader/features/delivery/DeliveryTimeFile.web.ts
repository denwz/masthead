import type { DeliveryTimeFile } from "./DeliveryTimeFile";

export type { DeliveryTimeFile } from "./DeliveryTimeFile";

const key = "slowpaper.delivery-time";

/** The web reader keeps the delivery time in the browser's local storage. */
export const deliveryTimeFile: DeliveryTimeFile = {
  readSync: () => globalThis.localStorage.getItem(key),
  write: async (text) => globalThis.localStorage.setItem(key, text),
};
