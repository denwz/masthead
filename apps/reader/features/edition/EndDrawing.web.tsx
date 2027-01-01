import { drawingAspectRatio, drawingWidth, usePalette } from "@slowpaper/ui";
import { Asset } from "expo-asset";
import { useEffect, useState } from "react";
import { Image } from "react-native";

import cup from "../../assets/drawings/cup.svg";

/** expo-image colours a vector's variables on the phone only, so the web reader puts the colours in itself. */
export function EndDrawing(): React.JSX.Element {
  const { ink, spot } = usePalette();
  const [vector, setVector] = useState("");
  useEffect(() => {
    let current = true;
    void readVector(cup).then((text) => {
      if (current) {
        setVector(text);
      }
    });
    return () => {
      current = false;
    };
  }, []);
  const coloured = vector.replace(/var\(--ink[^)]*\)/g, ink).replace(/var\(--spot[^)]*\)/g, spot);
  return (
    <Image
      source={{ uri: `data:image/svg+xml,${encodeURIComponent(coloured)}` }}
      style={{ width: drawingWidth, aspectRatio: drawingAspectRatio }}
      accessible={false}
    />
  );
}

async function readVector(asset: number): Promise<string> {
  const response = await fetch(Asset.fromModule(asset).uri);
  if (!response.ok) {
    throw new Error(`The drawing answered ${response.status}`);
  }
  return response.text();
}
