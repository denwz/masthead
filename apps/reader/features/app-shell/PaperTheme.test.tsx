import { describe, expect, it, jest } from "@jest/globals";
import { dayEdition, nightEdition } from "@slowpaper/ui";
import { renderHook } from "@testing-library/react-native";
import { useTheme } from "expo-router/build/react-navigation/core/theming/useTheme";
import type { ReactNode } from "react";

import { PaperTheme } from "./PaperTheme";

// The rest of expo-router does not load in Jest; these two are its own.
jest.mock("./Router", () => ({
  ...jest.requireActual<object>("expo-router/build/react-navigation/core/theming/ThemeProvider"),
  ...jest.requireActual<object>("expo-router/build/react-navigation/native/theming/DefaultTheme"),
}));

describe("PaperTheme", () => {
  it("gives the navigators the paper colour, and the new one when the phone changes to dark", async () => {
    let paper: string = dayEdition.paper;
    const wrapper = ({ children }: { children: ReactNode }): React.JSX.Element => (
      <PaperTheme paper={paper}>{children}</PaperTheme>
    );
    const { result, rerender } = await renderHook(() => useTheme().colors.background, { wrapper });
    expect(result.current).toBe(dayEdition.paper);

    paper = nightEdition.paper;
    await rerender({});
    expect(result.current).toBe(nightEdition.paper);
  });
});
