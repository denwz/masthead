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

/** Where a new version is written in full before it takes the old one's place. */
function nextFile(): File {
  return new File(Paths.document, "own-paper.next.json");
}

let lastWrite: Promise<void> = Promise.resolve();

/** The phone writes a file in place, so a crash halfway would leave neither the old Paper nor the new one. */
async function replaceOwnFile(text: string): Promise<void> {
  const next = nextFile();
  await next.write(text);
  next.moveSync(ownFile(), { overwrite: true });
}

/** In Documents, like the chosen Paper: kept on the phone and in its own backups, never sent anywhere (item 3). */
export const ownPaperFile: OwnPaperFile = {
  readSync: () => {
    const next = nextFile();
    // Moving a file over another removes the old one first: the app stopped between the two.
    if (!ownFile().exists && next.exists) {
      next.moveSync(ownFile());
    }
    const file = ownFile();
    return file.exists ? file.textSync() : null;
  },
  write: (text) => {
    const write = lastWrite.then(() => replaceOwnFile(text));
    lastWrite = write.catch(() => undefined);
    return write;
  },
  keepAside: () => {
    const aside = new File(Paths.document, `own-paper.unreadable-${Date.now()}.json`);
    ownFile().moveSync(aside);
  },
};
