/**
 * Where an archive keeps a record, in a quote or paragraph of its own between the record's title and its words. In a
 * quote it can start with any of the lines; a paragraph has to name the group or the collection first.
 */
const filingLines = [
  /<blockquote\b[^>]*>(?:\s|<[^>]*>)*(?:Record Group \d+|Collection(?: \S+)?|Series|File Unit):[\s\S]*?<\/blockquote>/gi,
  /<p\b[^>]*>(?:\s|<(?!\/p>)[^>]*>)*(?:Record Group \d+|Collection \S+):[\s\S]*?<\/p>/gi,
];

export function withoutFilingLines(html: string): string {
  return filingLines.reduce((left, lines) => left.replace(lines, " "), html);
}
