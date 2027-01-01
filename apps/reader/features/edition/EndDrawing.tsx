import { drawingAspectRatio, drawingWidth, usePalette } from "@slowpaper/ui";
import { Image } from "expo-image";

import cup from "../../assets/drawings/cup.svg";

/** The cup at the paper's end, in the ink and the second tone of the day or night edition. */
export function EndDrawing(): React.JSX.Element {
  const { ink, spot } = usePalette();
  return (
    <Image
      source={cup}
      svgVariables={{ "--ink": ink, "--spot": spot }}
      style={{ width: drawingWidth, aspectRatio: drawingAspectRatio }}
      accessible={false}
    />
  );
}
