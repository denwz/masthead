import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePalette } from "../../tokens/Palette";
import { PaperGrain } from "../PaperGrain";

export type PaperScreenProps = {
  children: ReactNode;
  /** The screen is a sheet below the status bar, so no strip covers its top. */
  isSheet?: boolean;
};

/** The paper behind a screen, with a strip of paper over the status bar so the page scrolls under it. */
export function PaperScreen({ children, isSheet = false }: PaperScreenProps): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { backgroundColor: palette.paper }]}>
      <PaperGrain />
      {children}
      {isSheet ? null : (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.statusBar, { height: insets.top, backgroundColor: palette.paper }]}
        >
          <PaperGrain />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  statusBar: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
});
