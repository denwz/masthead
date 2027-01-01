const limitMs = 30 * 1000;

/** An answer of iOS or Apple, or a failure after half a minute, so that a question they never answer can be asked again. */
export async function withinHalfAMinute<T>(answer: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeUp = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("There was no answer within half a minute")), limitMs);
  });
  try {
    return await Promise.race([answer, timeUp]);
  } finally {
    clearTimeout(timer);
  }
}
