/** Small checks for JSON read from outside: each throws a reason naming where the value was. */

/** Thrown inside the parser only, and turned into a reason before it returns. */
export class Unusable extends Error {}

export type Fields = Record<string, unknown>;

export function fail(subject: string, problem: string): never {
  throw new Unusable(`${subject} ${problem}`);
}

export function objectAt(value: unknown, path: string): Fields {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return fail(path, "is not an object");
  }
  return value as Fields;
}

export function listAt(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    return fail(path, "is not a list");
  }
  return value;
}

export function textAt(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    return fail(path, "is not text");
  }
  return value;
}

export function numberAt(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fail(path, "is not a number");
  }
  return value;
}

export function text(fields: Fields, key: string, path: string): string {
  return textAt(fields[key], `${path}.${key}`);
}

export function number(fields: Fields, key: string, path: string): number {
  return numberAt(fields[key], `${path}.${key}`);
}

export function nullableText(fields: Fields, key: string, path: string): string | null {
  return fields[key] === null ? null : text(fields, key, path);
}

export function nullableNumber(fields: Fields, key: string, path: string): number | null {
  return fields[key] === null ? null : number(fields, key, path);
}

export function flag(fields: Fields, key: string, path: string): boolean {
  const value = fields[key];
  if (typeof value !== "boolean") {
    return fail(`${path}.${key}`, "is not true or false");
  }
  return value;
}

/** Runs a parser that throws on unusable input, and returns its value or the reason instead. */
export function checked<T>(parse: () => T): { ok: true; value: T } | { ok: false; reason: string } {
  try {
    return { ok: true, value: parse() };
  } catch (error) {
    if (error instanceof Unusable) {
      return { ok: false, reason: error.message };
    }
    throw error;
  }
}

/** The names on a list that a file carries, such as sites, or `before` in a file from before it did. */
export function namesAt(fields: Fields, field: string, path: string, before: readonly string[]): readonly string[] {
  const names = fields[field];
  return names === undefined
    ? before
    : listAt(names, `${path}.${field}`).map((name, index) => textAt(name, `${path}.${field}[${index}]`));
}
