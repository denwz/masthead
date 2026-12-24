import { firstEditionFile, type FirstEditionFile } from "./FirstEditionFile";

/** Which day's Edition was the reader's first, for "Make it yours" (docs/specs/012-launch-essentials.md, item 4). */
export type FirstEdition = {
  /** Whether the Edition of this date is from the reader's first day. */
  isFirst: (date: string) => boolean;
  /** Remembers the first date printed; later ones change nothing. */
  printed: (date: string) => void;
};

type Log = (message: string, cause?: unknown) => void;

function storedDate(text: string, log: Log): string | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    log("The first Edition's date is not JSON", cause);
    return null;
  }
  if (typeof json !== "object" || json === null || !("date" in json) || typeof json.date !== "string") {
    log("The first Edition's file holds no date");
    return null;
  }
  return json.date;
}

export function firstEditionFrom(file: FirstEditionFile, log: Log): FirstEdition {
  let first: string | null | undefined;

  function read(): string | null {
    let text: string | null;
    try {
      text = file.readSync();
    } catch (cause) {
      log("The first Edition's date could not be read", cause);
      return null;
    }
    return text === null ? null : storedDate(text, log);
  }

  function current(): string | null {
    if (first === undefined) {
      first = read();
    }
    return first;
  }

  return {
    isFirst: (date) => (current() ?? date) === date,
    printed: (date) => {
      if (current() !== null) {
        return;
      }
      first = date;
      file.write(JSON.stringify({ date })).catch((cause: unknown) => {
        log("The first Edition's date could not be remembered on the phone", cause);
      });
    },
  };
}

export const firstEdition: FirstEdition = firstEditionFrom(firstEditionFile, (message, cause) =>
  console.error(message, ...(cause === undefined ? [] : [cause])),
);
