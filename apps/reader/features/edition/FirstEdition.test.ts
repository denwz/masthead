import { describe, expect, it, jest } from "@jest/globals";

import { firstEditionFrom } from "./FirstEdition";
import type { FirstEditionFile } from "./FirstEditionFile";

function phone(text: string | null): { file: FirstEditionFile; written: string[] } {
  const written: string[] = [];
  return {
    file: {
      readSync: () => text,
      write: async (next) => {
        written.push(next);
      },
    },
    written,
  };
}

describe("the reader's first Edition", () => {
  it("is the first one printed on this phone, whichever Paper is read that day", () => {
    const { file, written } = phone(null);
    const first = firstEditionFrom(file, jest.fn());
    expect(first.isFirst("2026-12-14")).toBe(true);
    first.printed("2026-12-14");
    first.printed("2026-12-14");
    expect(first.isFirst("2026-12-14")).toBe(true);
    expect(written).toEqual(['{"date":"2026-12-14"}']);
  });

  it("is never the next day's, in the same run or after a restart", () => {
    const { file, written } = phone(null);
    const first = firstEditionFrom(file, jest.fn());
    first.printed("2026-12-14");
    first.printed("2026-12-15");
    expect(first.isFirst("2026-12-15")).toBe(false);
    expect(written).toHaveLength(1);

    const restarted = firstEditionFrom(phone(written[0] as string).file, jest.fn());
    expect(restarted.isFirst("2026-12-14")).toBe(true);
    expect(restarted.isFirst("2026-12-15")).toBe(false);
  });

  it("starts again when the file cannot be read or holds no date, and says why", () => {
    const log = jest.fn();
    const unreadable: FirstEditionFile = {
      readSync: () => {
        throw new Error("disk error");
      },
      write: async () => undefined,
    };
    expect(firstEditionFrom(unreadable, log).isFirst("2026-12-14")).toBe(true);
    expect(firstEditionFrom(phone("{").file, log).isFirst("2026-12-14")).toBe(true);
    expect(firstEditionFrom(phone('{"date":7}').file, log).isFirst("2026-12-14")).toBe(true);
    expect(log).toHaveBeenCalledTimes(3);
  });

  it("holds for this run when it cannot be written, and says why", async () => {
    const log = jest.fn();
    const full: FirstEditionFile = { readSync: () => null, write: async () => Promise.reject(new Error("disk full")) };
    const first = firstEditionFrom(full, log);
    first.printed("2026-12-14");
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
    expect(first.isFirst("2026-12-15")).toBe(false);
    expect(log).toHaveBeenCalledWith(
      "The first Edition's date could not be remembered on the phone",
      expect.any(Error),
    );
  });
});
