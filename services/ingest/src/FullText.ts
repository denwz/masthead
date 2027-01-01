import { type StoryNode, type TextBlock, wholeStory } from "@slowpaper/core";
import { type DefaultTreeAdapterTypes, parseFragment } from "parse5";

import { withoutNul } from "./Text.ts";

/** Deeper than any story, so that the paper refuses one that reaches it. */
const deepestRead = 250;

/** The tree parse5 made, as the paper reads it. Comments say nothing. A tree too deep to be a story is cut off. */
function storyNodes(children: readonly DefaultTreeAdapterTypes.ChildNode[], depth = 0): StoryNode[] {
  return children.flatMap((child): StoryNode[] => {
    if ("tagName" in child) {
      const attributes = Object.fromEntries(child.attrs.map(({ name, value }) => [name, value]));
      const inside = depth === deepestRead ? [] : storyNodes(child.childNodes, depth + 1);
      return [{ tag: child.tagName, attributes, children: inside }];
    }
    return child.nodeName === "#text" ? [(child as DefaultTreeAdapterTypes.TextNode).value] : [];
  });
}

/** The story in the feed's HTML as plain blocks, or null when it isn't whole (spec 014, items 3 and 6). */
export function wholeText(storyHtml: string, pageUrl: string): TextBlock[] | null {
  return wholeStory(storyNodes(parseFragment(withoutNul(storyHtml)).childNodes), pageUrl);
}
