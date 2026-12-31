import { File, Paths } from "expo-file-system";

/** One file the reader's own things are kept in, so a test can stand in for it. */
export type DocumentFile = {
  /** Read at once, so the first frame knows what it holds. */
  readSync: () => string | null;
  write: (text: string) => Promise<void>;
  /** Moves an unreadable file aside, so a later change never overwrites what the reader made. */
  keepAside: () => void;
  /** Only in a browser, where Slowpaper can be open in two tabs: what the other one writes. */
  otherTabs?: {
    /** Whether another tab wrote since this one last read or wrote. */
    haveWritten: () => boolean;
    onWrite: (listener: () => void) => void;
  };
};

/** In Documents: kept on the phone and in its own backups, never sent anywhere. */
export function documentFile(name: string): DocumentFile {
  const current = (): File => new File(Paths.document, `${name}.json`);
  /** Where a new version is written in full before it takes the old one's place. */
  const nextFile = (): File => new File(Paths.document, `${name}.next.json`);
  let lastWrite: Promise<void> = Promise.resolve();

  /** The phone writes a file in place, so a crash halfway would leave neither the old version nor the new one. */
  async function replace(text: string): Promise<void> {
    const next = nextFile();
    await next.write(text);
    next.moveSync(current(), { overwrite: true });
  }

  return {
    readSync: () => {
      const next = nextFile();
      // Moving a file over another removes the old one first: the app stopped between the two.
      if (!current().exists && next.exists) {
        next.moveSync(current());
      }
      const file = current();
      return file.exists ? file.textSync() : null;
    },
    write: (text) => {
      const write = lastWrite.then(() => replace(text));
      lastWrite = write.catch(() => undefined);
      return write;
    },
    keepAside: () => {
      const aside = new File(Paths.document, `${name}.unreadable-${Date.now()}.json`);
      current().moveSync(aside);
    },
  };
}
