import { usePalette } from "@slowpaper/ui";
import { useEffect } from "react";

/** On a computer, what has the keyboard's focus gets an outline in the accent (docs/specs/026-the-morning-broadsheet.md, item 5). */
export function useFocusOutline(): void {
  const { accent } = usePalette();
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `:focus-visible { outline: 2px solid ${accent}; outline-offset: 2px; }`;
    document.head.append(style);
    return () => style.remove();
  }, [accent]);
}
