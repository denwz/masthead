/**
 * The parts of expo-router the app uses, each from its own file. The package's index also brings its tabs, its
 * experimental stack and its error screen, about 65 KB of the iOS bundle (ADR 0002, condition 5).
 */
export { useLocalSearchParams } from "expo-router/build/hooks/useLocalSearchParams";
export { router } from "expo-router/build/imperative-api";
export { Link } from "expo-router/build/link/Link";
export { Redirect } from "expo-router/build/link/Redirect";
export { ThemeProvider } from "expo-router/build/react-navigation/core/theming/ThemeProvider";
export { DefaultTheme } from "expo-router/build/react-navigation/native/theming/DefaultTheme";
export type { Href } from "expo-router/build/types";
export { useFocusEffect } from "expo-router/build/useFocusEffect";
export { useIsFocused } from "expo-router/build/useIsFocused";
export { Stack } from "expo-router/stack";
