import { File, Paths } from "expo-file-system";

/** The file that holds the reader's own Paper, so a test can stand in for it. */
export type OwnPaperFile = {
  /** Read at once, so the first frame knows the Paper's name. */
  readSync: () => string | null;
  write: (text: string) => Promise<void>;
  /** Moves an unreadable file aside, so a later edit never overwrites what the reader made. */
  keepAside: () => void;
};

function ownFile(): File {
  return new File(Paths.document, "own-paper.json");
}

/** In Documents, like the chosen Paper: kept on the phone and in its own backups, never sent anywhere (item 3). */
export const ownPaperFile: OwnPaperFile = {
  readSync: () => {
    const file = ownFile();
    return file.exists ? file.textSync() : null;
  },
  write: (text) => ownFile().write(text),
  keepAside: () => {
    const aside = new File(Paths.document, `own-paper.unreadable-${Date.now()}.json`);
    ownFile().move(aside);
  },
};
