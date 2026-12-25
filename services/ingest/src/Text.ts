/** Postgres stores no NUL character in text, and it shows as nothing. */
export function withoutNul(text: string): string {
  return text.replaceAll("\0", "");
}
