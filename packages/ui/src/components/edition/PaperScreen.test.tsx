import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { StyleSheet, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { printNightEdition } from "../../testing/NightEdition";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { PaperScreen } from "./PaperScreen";

const statusBarHeight = 59;

function OnAPhone({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 402, height: 874 },
        insets: { top: statusBarHeight, right: 0, bottom: 34, left: 0 },
      }}
    >
      {children}
    </SafeAreaProvider>
  );
}

function statusBarStrip(): { height?: unknown; backgroundColor?: unknown } {
  const screenView = screen.getByText("Front page").parent;
  const strip = screenView?.children.at(-1);
  if (strip === undefined || typeof strip === "string") {
    throw new Error("PaperScreen drew no status bar strip");
  }
  return StyleSheet.flatten(strip.props.style);
}

describe("PaperScreen", () => {
  it("lays the page on paper with a strip of paper over the status bar", async () => {
    await render(
      <OnAPhone>
        <PaperScreen>
          <Text>Front page</Text>
        </PaperScreen>
      </OnAPhone>,
    );

    expect(StyleSheet.flatten(screen.getByText("Front page").parent?.props.style).backgroundColor).toBe(
      dayEdition.paper,
    );
    expect(statusBarStrip()).toMatchObject({ height: statusBarHeight, backgroundColor: dayEdition.paper });
  });

  it("uses the night paper in the night edition", async () => {
    printNightEdition();
    await render(
      <OnAPhone>
        <PaperScreen>
          <Text>Front page</Text>
        </PaperScreen>
      </OnAPhone>,
    );
    expect(statusBarStrip()).toMatchObject({ backgroundColor: nightEdition.paper });
  });
});
