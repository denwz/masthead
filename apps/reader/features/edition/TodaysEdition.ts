const listeners = new Set<() => void>();

/**
 * Asks the Edition screen to open today's paper again. iOS keeps the app in memory overnight, so the paper on
 * screen can be yesterday's when the reader taps this morning's notification (spec 011, item 7).
 */
export function openTodaysEdition(): void {
  listeners.forEach((listener) => listener());
}

export function onOpenTodaysEdition(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
