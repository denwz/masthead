import { sourceNames } from "./SourceNames.ts";

/** Our names put the edition or subject of a feed in brackets after its publisher: "The Conversation (UK edition)". */
const publishers = new Map(Object.entries(sourceNames).map(([id, name]) => [id, name.replace(/ \([^)]*\)$/, "")]));

/** What the Front Page counts as one source (spec 015, item 6): all of a publisher's feeds, or a reader's own feed. */
export function publisherOf(sourceId: string): string {
  return publishers.get(sourceId) ?? sourceId;
}
