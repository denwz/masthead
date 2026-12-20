import { space, usePalette } from "@slowpaper/ui";
import { Text, View } from "react-native";

type FontLoadErrorProps = {
  error: Error;
};

/** Set in the system font at the system size, since the paper's own fonts are the thing that failed. */
export function FontLoadError({ error }: FontLoadErrorProps): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: space.xl, backgroundColor: palette.paper }}>
      <Text accessibilityRole="alert" style={{ color: palette.ink }}>
        {`The paper’s fonts didn’t load (${error.message}). Close Slowpaper and open it again.`}
      </Text>
    </View>
  );
}
