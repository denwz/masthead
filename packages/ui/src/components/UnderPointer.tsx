import { createContext, useContext, useState } from "react";
import { Pressable, type PressableProps } from "react-native";

/** What a pointer over a link underlines: the headline of a story, or every word of a short link. */
type Underlined = "headline" | "all";

const UnderPointerContext = createContext<Underlined | null>(null);

/** What is underlined around this text now that a pointer is over its link; null when none is. */
export function useUnderPointer(): Underlined | null {
  return useContext(UnderPointerContext);
}

export type LinkPressableProps = Omit<PressableProps, "children" | "onHoverIn" | "onHoverOut"> & {
  underlines: Underlined;
  children: React.ReactNode;
};

/** A link whose words are underlined under a pointer, as on a computer (docs/specs/026-the-morning-broadsheet.md, item 5). */
export function LinkPressable({ underlines, children, ...pressable }: LinkPressableProps): React.JSX.Element {
  const [isUnder, setIsUnder] = useState(false);
  return (
    <Pressable {...pressable} onHoverIn={() => setIsUnder(true)} onHoverOut={() => setIsUnder(false)}>
      <UnderPointerContext value={isUnder ? underlines : null}>{children}</UnderPointerContext>
    </Pressable>
  );
}
