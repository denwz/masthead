import { sourceNames } from "./SourceNames.ts";

/** Our names put the edition or subject of a feed in brackets after its publisher: "The Conversation (UK edition)". */
const publishers = new Map(Object.entries(sourceNames).map(([id, name]) => [id, name.replace(/ \([^)]*\)$/, "")]));

/** Who publishes one of our sources, so that all feeds of one publisher count together (spec 015, item 6). */
export function publisherOf(sourceId: string): string {
  return publishers.get(sourceId) ?? sourceId;
}
