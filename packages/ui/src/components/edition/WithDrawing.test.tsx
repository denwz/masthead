import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text, useWindowDimensions } from "react-native";

import { WithDrawing } from "./WithDrawing";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions");
const windowDimensions = jest.mocked(useWindowDimensions);

async function printAt(fontScale: number): Promise<void> {
  windowDimensions.mockReturnValue({ width: 402, height: 874, scale: 3, fontScale });
  await render(
    <WithDrawing drawing={<Text>a bell</Text>}>
      <Text>News</Text>
    </WithDrawing>,
  );
}

describe("WithDrawing", () => {
  beforeEach(() => {
    windowDimensions.mockReset();
  });

  it("keeps the drawing away from VoiceOver", async () => {
    await printAt(1);
    expect(screen.queryByText("a bell")).toBeNull();
    expect(screen.getByText("a bell", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText("News")).toBeOnTheScreen();
  });

  it("stands beside the words, and above them when the text is large", async () => {
    await printAt(1.4);
    expect(directionOfTheRow()).toBe("row");
    await printAt(1.5);
    expect(directionOfTheRow()).toBeUndefined();
  });
});

function directionOfTheRow(): string | undefined {
  return StyleSheet.flatten(screen.getByText("News").parent?.parent?.props.style).flexDirection;
}
