import { Directory, File, Paths } from "expo-file-system";

/** The storage that the share button and the app share; plugins/withShareButton.js gives it to both. */
export const sharedStorage = "group.app.slowpaper.reader";

export type SharedFile = { name: string; readSync: () => string; remove: () => void };

/** Where the share button leaves pages while the app is closed (docs/specs/021-your-whole-morning.md, step 1). */
export type SharedInbox = {
  /** False in a build that has no share button. */
  isHere: () => boolean;
  /** One file for each shared page, the oldest first. */
  files: () => SharedFile[];
};

function container(): Directory | undefined {
  return Paths.appleSharedContainers[sharedStorage];
}

export const sharedInbox: SharedInbox = {
  isHere: () => container() !== undefined,
  files: () => {
    const shared = container();
    const folder = shared === undefined ? undefined : new Directory(shared, "Parked");
    if (folder?.exists !== true) {
      return [];
    }
    return folder
      .list()
      .filter((entry): entry is File => entry instanceof File && entry.name.endsWith(".json"))
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .map((file) => ({ name: file.name, readSync: () => file.textSync(), remove: () => file.delete() }));
  },
};
