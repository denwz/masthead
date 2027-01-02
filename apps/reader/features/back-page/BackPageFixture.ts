import { fileInMemory } from "../parked/ParkedFixture";
import { type BackPageStore, backPageStoreFrom } from "./BackPageStore";

/** A back page that no file holds, for tests. */
export function backPageInMemory(): BackPageStore {
  return backPageStoreFrom(fileInMemory(), () => undefined);
}
