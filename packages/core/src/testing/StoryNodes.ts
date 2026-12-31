import { type DefaultTreeAdapterTypes, parseFragment } from "parse5";

import type { StoryNode } from "../WholeStory.ts";

function nodesOf(children: readonly DefaultTreeAdapterTypes.ChildNode[], depth: number): StoryNode[] {
  return children.flatMap((child): StoryNode[] => {
    if ("tagName" in child) {
      const attributes = Object.fromEntries(child.attrs.map(({ name, value }) => [name, value]));
      return [{ tag: child.tagName, attributes, children: depth === 0 ? [] : nodesOf(child.childNodes, depth - 1) }];
    }
    return "value" in child ? [child.value] : [];
  });
}

/** HTML as a browser reads it, for tests. Cut off below a depth that no story has. */
export function storyNodes(html: string): StoryNode[] {
  return nodesOf(parseFragment(html).childNodes, 250);
}
