/**
 * The catalogue's feeds about everything, as opposed to one subject. They decide a Story's Section only when no
 * feed about one subject carries it (docs/specs/015-a-fuller-paper.md, item 2).
 */
export const generalFeeds: ReadonlySet<string> = new Set([
  "govuk-news",
  "conversation-uk",
  "conversation-us",
  "the-conversation",
  "conversation-canada",
  "conversation-africa",
  "global-voices",
]);
