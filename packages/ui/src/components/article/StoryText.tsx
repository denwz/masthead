import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import type { TypeRoleName } from "../../tokens/TypeRoles";
import { Type } from "../Type";

export type StoryRun = { text: string; em?: true; strong?: true; url?: string };

export type StoryBlock = {
  kind: "paragraph" | "heading" | "quote" | "item";
  runs: readonly StoryRun[];
  /** "•" or a number, at the start of a list item. */
  marker?: string;
};

export type StoryTextProps = {
  blocks: readonly StoryBlock[];
  onOpenLink: (url: string) => void;
  /** Why the link to this address did not open, printed under the words that hold it. */
  notice?: { url: string; line: string };
};

function bodyRole(run: StoryRun): TypeRoleName {
  return run.strong ? "bodyStrong" : run.em ? "bodyEmphasis" : "body";
}

function Run({
  run,
  role,
  onOpenLink,
}: {
  run: StoryRun;
  role: TypeRoleName;
  onOpenLink: (url: string) => void;
}): React.JSX.Element {
  const palette = usePalette();
  const { url } = run;
  if (url === undefined) {
    return <Type role={role}>{run.text}</Type>;
  }
  return (
    <Type
      role={role}
      accessibilityRole="link"
      onPress={() => onOpenLink(url)}
      style={[styles.link, { textDecorationColor: palette.muted }]}
    >
      {run.text}
    </Type>
  );
}

function Block({
  block,
  isUnderHeading,
  onOpenLink,
}: {
  block: StoryBlock;
  isUnderHeading: boolean;
  onOpenLink: (url: string) => void;
}): React.JSX.Element {
  const palette = usePalette();
  if (block.kind === "heading") {
    return (
      <Type role="headline" accessibilityRole="header" style={styles.heading}>
        {block.runs.map((run, index) => (
          <Run key={index} run={run} role="headline" onOpenLink={onOpenLink} />
        ))}
      </Type>
    );
  }
  const words = block.runs.map((run, index) => (
    <Run key={index} run={run} role={bodyRole(run)} onOpenLink={onOpenLink} />
  ));
  if (block.kind === "item") {
    return (
      <View style={styles.item}>
        <Type role="body" style={styles.marker}>
          {block.marker ?? ""}
        </Type>
        <Type role="body" style={styles.itemWords}>
          {words}
        </Type>
      </View>
    );
  }
  return (
    <View
      style={[
        isUnderHeading ? styles.close : styles.paragraph,
        block.kind === "quote" && [styles.quote, { borderLeftColor: palette.muted }],
      ]}
    >
      <Type role="body">{words}</Type>
    </View>
  );
}

/** A story's whole text in the paper's own type, under its first lines (docs/specs/014-full-stories.md, item 1). */
export function StoryText({ blocks, onOpenLink, notice }: StoryTextProps): React.JSX.Element {
  return (
    <>
      {blocks.map((block, index) => (
        <Fragment key={index}>
          <Block block={block} isUnderHeading={blocks[index - 1]?.kind === "heading"} onOpenLink={onOpenLink} />
          {notice !== undefined && block.runs.some((run) => run.url === notice.url) ? (
            <Type role="summary" tone="muted" style={styles.close}>
              {notice.line}
            </Type>
          ) : null}
        </Fragment>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  paragraph: { marginTop: space.l },
  close: { marginTop: space.s },
  heading: { marginTop: space.xxl },
  quote: { paddingLeft: space.l, borderLeftWidth: 1 },
  item: { marginTop: space.m, flexDirection: "row", gap: space.s },
  marker: { minWidth: space.l, flexShrink: 0 },
  itemWords: { flex: 1 },
  link: { textDecorationLine: "underline" },
});
