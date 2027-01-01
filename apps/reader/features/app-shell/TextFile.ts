import { Asset } from "expo-asset";
import { File } from "expo-file-system";

/** The text of a file that is part of the app, at once; null where it has to be fetched or copied first. */
export function readTextFileNow(file: number): string | null {
  const { uri } = Asset.fromModule(file);
  return uri.startsWith("file:") ? new File(uri).textSync() : null;
}

/** The text of a file that is part of the app, so it needs no network. */
export async function readTextFile(file: number): Promise<string> {
  const { localUri } = await Asset.fromModule(file).downloadAsync();
  if (localUri === null) {
    throw new Error("The file is not on the phone");
  }
  return new File(localUri).text();
}
