import type { Licence, TextBlock } from "@slowpaper/core";

/** Where a story says whose it is: in its first lines, or its last. */
const openingBlocks = 2;
const closingBlocks = 3;

const elsewhereFirst =
  /\b(?:originally|first) (?:written|published|posted|appeared|printed)\b|\bre-?(?:published|printed|posted) (?:from|with|by|here)\b|\bcross-?posted\b|\bexcerpted from\b|\bused with permission\b|\ba version of this (?:post|story|article|piece)\b/i;
const reserved = /\ball rights reserved\b|(?:\bcopyright|©|\(c\))\s*(?:©|\(c\))?\s*\d{4}\b/i;
/** A Creative Commons licence that keeps a story out of a commercial app, or allows no changes. */
const narrower = /\bnon-?commercial\b|\bCC[ -]BY(?:-SA)?-N[CD]\b/i;

/** A Creative Commons address without its language or form, such as "/licenses/by-nc/4.0". */
function creativeCommons(url: string): string | undefined {
  return /creativecommons\.org(\/(?:licenses|publicdomain)\/[a-z-]+\/\d\.\d)/.exec(url.toLowerCase())?.[1];
}

/**
 * Whether a story says that other terms apply to it than its source's licence: it names a narrower licence, links
 * to another one, or appeared elsewhere first. Such a story is another's to allow, so its text isn't taken (spec
 * 014, item 3).
 */
export function namesOtherTerms(blocks: readonly TextBlock[], licence: Licence): boolean {
  const words = blocks.map((block) => block.runs.map((run) => run.text).join(""));
  const edges = [...words.slice(0, openingBlocks), ...words.slice(-closingBlocks)];
  const linked = blocks.flatMap((block) => block.runs.map((run) => creativeCommons(run.url ?? "")));
  return (
    words.some((text) => narrower.test(text)) ||
    edges.some((text) => elsewhereFirst.test(text) || reserved.test(text)) ||
    linked.some((other) => other !== undefined && other !== creativeCommons(licence.url))
  );
}
