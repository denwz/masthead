import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import type { EditionStorage } from "./Storage.ts";

function hasCode(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}

async function readIfThere(file: string): Promise<string | null> {
  try {
    return await readFile(file, { encoding: "utf8" });
  } catch (error) {
    if (hasCode(error, "ENOENT")) {
      return null;
    }
    throw error;
  }
}

async function listIfThere(folder: string): Promise<string[]> {
  try {
    const entries = await readdir(folder, { withFileTypes: true });
    return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  } catch (error) {
    if (hasCode(error, "ENOENT")) {
      return [];
    }
    throw error;
  }
}

export type FolderStorage = EditionStorage & {
  /** The Cache-Control an object was written with, which a CDN would send. */
  cacheControl: (path: string) => Promise<string | null>;
};

/**
 * Editions kept in a folder, for development and tests. Each object's Cache-Control is kept beside it.
 * A replaced object is written whole and then renamed into place, so a reader never sees half of it.
 */
export function folderStorage(root: string): FolderStorage {
  const fileOf = (path: string): string => join(root, path);
  const cacheFileOf = (path: string): string => `${fileOf(path)}.cache-control`;
  return {
    description: `the folder ${root}`,
    put: async (path, body, { cacheControl, overwrite }) => {
      const file = fileOf(path);
      await mkdir(dirname(file), { recursive: true });
      if (overwrite) {
        await writeFile(`${file}.partial`, body);
        await rename(`${file}.partial`, file);
      } else {
        try {
          await writeFile(file, body, { flag: "wx" });
        } catch (error) {
          if (hasCode(error, "EEXIST")) {
            return "exists";
          }
          throw error;
        }
      }
      await writeFile(cacheFileOf(path), cacheControl);
      return "written";
    },
    get: (path) => readIfThere(fileOf(path)),
    list: async (folder) => {
      const entries = await listIfThere(fileOf(folder));
      return entries.filter((name) => !/\.(cache-control|partial)$/.test(name));
    },
    remove: async (paths) => {
      for (const path of paths) {
        await rm(fileOf(path), { force: true });
        await rm(cacheFileOf(path), { force: true });
      }
    },
    cacheControl: (path) => readIfThere(cacheFileOf(path)),
  };
}
