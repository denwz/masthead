import { Asset } from "expo-asset";

import licences from "../../assets/licences.txt";

/** The web reader fetches the file from where the app is served. */
export async function readLicences(): Promise<string> {
  const response = await fetch(Asset.fromModule(licences).uri);
  if (!response.ok) {
    throw new Error(`The licences answered ${response.status}`);
  }
  return response.text();
}
