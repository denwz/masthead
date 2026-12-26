import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { smallPictureSize } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";

export type ImageWellProps = {
  /** Describes the picture to VoiceOver. Without one the well is decoration and stays hidden. */
  accessibilityLabel?: string;
  /** The picture, drawn by the app over the wash, which shows while it loads or when it fails. */
  children?: ReactNode;
  /** A small square beside a story's text, instead of a 3:2 picture as wide as its column. */
  small?: boolean;
  /** Its height in points, instead of the 3:2 of a picture as wide as its column. */
  height?: number;
};

export function ImageWell({ accessibilityLabel, children, small = false, height }: ImageWellProps): React.JSX.Element {
  const palette = usePalette();
  const wide = height === undefined ? styles.wide : { width: "100%" as const, height };
  const style = [styles.well, small ? styles.small : wide, { backgroundColor: palette.imageWash }];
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
  well: { overflow: "hidden" },
  wide: { width: "100%", aspectRatio: 3 / 2 },
  small: { width: smallPictureSize, height: smallPictureSize },
});
