import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import ColumnStory from "@/components/ColumnStory";
import { space, usePalette } from "@/design/Tokens";
import { StoryVariant } from "@/edition/Layout";
import { Story } from "@/edition/Types";

type ColumnsRowProps = {
  stories: Story[];
  variant: StoryVariant;
  columnCount: number;
  isWide: boolean;
};

/**
 * Stories side by side with column rules between them. A short last row keeps
 * full column widths rather than stretching, so the grid stays true.
 */
export default function ColumnsRow({ stories, variant, columnCount, isWide }: ColumnsRowProps): React.JSX.Element {
  const palette = usePalette();
  const slots = Math.max(columnCount, stories.length);
  const emptySlots = slots - stories.length;
  const showImages = variant === "secondary";

  return (
    <View style={[styles.row, { borderTopColor: palette.rule }]}>
      {stories.map((story, index) => (
        <Fragment key={story.id}>
          {index > 0 ? <View style={[styles.columnRule, { backgroundColor: palette.rule }]} /> : null}
          <View style={styles.column}>
            <ColumnStory story={story} variant={variant} showImage={showImages} isWide={isWide} />
          </View>
        </Fragment>
      ))}
      {Array.from({ length: emptySlots }, (_, index) => (
        <View key={`empty-${index}`} style={[styles.column, styles.emptyColumn]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: space.l,
  },
  column: {
    flex: 1,
  },
  emptyColumn: {
    marginLeft: space.l * 2 + StyleSheet.hairlineWidth,
  },
  columnRule: {
    width: StyleSheet.hairlineWidth,
    marginHorizontal: space.l,
  },
});
