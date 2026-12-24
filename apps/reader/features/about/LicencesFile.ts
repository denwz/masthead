import { Asset } from "expo-asset";
import { File } from "expo-file-system";

import licences from "../../assets/licences.txt";

/** The text of assets/licences.txt, which scripts/write-licences.mjs writes. It is part of the app, so it needs no network. */
export async function readLicences(): Promise<string> {
  const { localUri } = await Asset.fromModule(licences).downloadAsync();
  if (localUri === null) {
    throw new Error("The licences are not on the phone");
  }
  return new File(localUri).text();
}
