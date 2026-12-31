import type { Rule } from "./Domain.ts";

/** The sources the reader left out. */
export function mutedIn(rules: readonly Rule[]): ReadonlySet<string> {
  return new Set(rules.flatMap((rule) => (rule.kind === "mute_source" ? [rule.sourceId] : [])));
}
