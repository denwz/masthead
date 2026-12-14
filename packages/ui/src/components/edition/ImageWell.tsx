import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { usePalette } from "../../tokens/Palette";

export type ImageWellProps = {
  /** Describes the picture to VoiceOver. Without one the well is decoration and stays hidden. */
  accessibilityLabel?: string;
  /** The picture, drawn by the app over the wash, which shows while it loads or when it fails. */
  children?: ReactNode;
};

export function ImageWell({ accessibilityLabel, children }: ImageWellProps): React.JSX.Element {
  const palette = usePalette();
  const style = [styles.well, { backgroundColor: palette.imageWash }];
  if (accessibilityLabel) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={style}>
        {children}
      </View>
    );
  }
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={style}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  well: { width: "100%", aspectRatio: 3 / 2, overflow: "hidden" },
});
