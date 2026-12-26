import { drawingAspectRatio, usePalette } from "@slowpaper/ui";
import { Image } from "expo-image";

import { type DrawingName, drawings } from "./Drawings";

export type DrawingProps = { name: DrawingName; width: number };

/** One of the paper's drawings, in the ink and the amber of the day or night edition (spec 016, item 9). */
export function Drawing({ name, width }: DrawingProps): React.JSX.Element {
  const { ink, spot } = usePalette();
  return (
    <Image
      source={drawings[name]}
      // The list reuses its rows: without a key the last row's drawing stays until this one is ready.
      recyclingKey={name}
      svgVariables={{ "--ink": ink, "--spot": spot }}
      style={{ width, aspectRatio: drawingAspectRatio }}
      accessible={false}
    />
  );
}
