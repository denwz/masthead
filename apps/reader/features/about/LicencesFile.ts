import licences from "../../assets/licences.txt";
import { readTextFile } from "../app-shell/TextFile";

/** The text of assets/licences.txt, which scripts/write-licences.mjs writes. */
export function readLicences(): Promise<string> {
  return readTextFile(licences);
}
