import { DefaultTheme, ThemeProvider } from "./Router";

/**
 * Gives the navigators the paper colour for the view behind their pages. By default expo-router paints it light
 * grey, in the dark too, and it shows around the page while a story zooms shut.
 */
export function PaperTheme({ paper, children }: { paper: string; children: React.ReactNode }): React.JSX.Element {
  const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: paper } };
  return <ThemeProvider value={theme}>{children}</ThemeProvider>;
}
