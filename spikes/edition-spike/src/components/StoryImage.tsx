import { Image } from "expo-image";
import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { fonts, space, typeScale, usePalette } from "@/design/Tokens";
import { imageUri } from "@/edition/SampleEdition";
import { StoryImage as StoryImageData } from "@/edition/Types";

type StoryImageProps = {
  image: StoryImageData;
  showCaption: boolean;
};

const imageWidth = 1200;
const imageHeight = 800;

/** Story picture that zooms into the article view (iOS 18+ native zoom transition). */
export default function StoryImage({ image, showCaption }: StoryImageProps): React.JSX.Element {
  const palette = usePalette();

  return (
    <View style={styles.container}>
      <Link.AppleZoom>
        <Image
          source={imageUri(image.seed, imageWidth, imageHeight)}
          style={StyleSheet.flatten([styles.image, { backgroundColor: palette.imageWash }])}
          contentFit="cover"
          transition={120}
          recyclingKey={image.seed}
          accessibilityIgnoresInvertColors
        />
      </Link.AppleZoom>
      {showCaption ? (
        <Text style={[styles.caption, { color: palette.muted }]}>
          {image.caption} <Text style={styles.credit}>{image.credit}</Text>
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: space.m,
  },
  image: {
    width: "100%",
    aspectRatio: imageWidth / imageHeight,
  },
  caption: {
    fontFamily: fonts.bodyItalic,
    fontSize: typeScale.caption,
    lineHeight: 16,
    marginTop: space.xs,
  },
  credit: {
    fontFamily: fonts.utility,
  },
});
