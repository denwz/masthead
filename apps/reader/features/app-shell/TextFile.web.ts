import { Asset } from "expo-asset";

export function readTextFileNow(): string | null {
  return null;
}

/** The web reader fetches the file from where the app is served. */
export async function readTextFile(file: number): Promise<string> {
  const response = await fetch(Asset.fromModule(file).uri);
  if (!response.ok) {
    throw new Error(`The file answered ${response.status}`);
  }
  return response.text();
}
