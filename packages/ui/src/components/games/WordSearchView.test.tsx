import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { sudokuSquare } from "../../tokens/Layout";
import { WordSearchView, type WordSearchViewProps } from "./WordSearchView";

const squares: WordSearchViewProps["squares"] = Array.from({ length: 81 }, (_, square) => ({
  letter: "A",
  number: null,
  isCurrent: square === 1,
  isInWord: false,
  isWrong: false,
  accessibilityLabel: `Square ${square}`,
}));

const words: WordSearchViewProps["words"] = [
  { word: "OCEAN", isFound: true, accessibilityLabel: "ocean, found" },
  { word: "ROBOT", isFound: false, accessibilityLabel: "robot" },
];

function view(changes: Partial<WordSearchViewProps> = {}): React.JSX.Element {
  return (
    <WordSearchView
      width={343}
      title="Word search"
      note="They run across."
      columns={9}
      squares={squares}
      words={words}
      current={null}
      action={null}
      onSquare={jest.fn()}
      {...changes}
    />
  );
}

const styleOf = (node: ReturnType<typeof screen.getByText>): Record<string, unknown> =>
  StyleSheet.flatten(node.props.style);
const squaresOf = (): ReturnType<typeof screen.getAllByRole> => screen.getAllByRole("button", { name: /^Square/ });

describe("WordSearchView", () => {
  it("reads every square, says which is chosen, and passes on a tap", async () => {
    const onSquare = jest.fn();
    await render(view({ onSquare }));
    expect(squaresOf()).toHaveLength(81);
    expect(squaresOf()[1]).toBeSelected();
    await fireEvent.press(squaresOf()[80] as ReturnType<typeof screen.getByText>);
    expect(onSquare).toHaveBeenCalledWith(80);
  });

  it("strikes through the words that were found, and says so", async () => {
    await render(view());
    expect(styleOf(screen.getByLabelText("ocean, found")).textDecorationLine).toBe("line-through");
    expect(styleOf(screen.getByLabelText("robot")).textDecorationLine).toBeUndefined();
  });

  it("shows how to begin and what the reader can do", async () => {
    const onPress = jest.fn();
    await render(view({ current: "Tap the first letter.", action: { label: "Show the answers", onPress } }));
    expect(screen.getByText("Tap the first letter.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Show the answers" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([288, 343, 768, 1130])("fits in a paper of %d points, with squares of 32 points or more", async (width) => {
    await render(view({ width }));
    const side = Number(styleOf(squaresOf()[0] as ReturnType<typeof screen.getByText>).width);
    expect(side).toBeGreaterThanOrEqual(sudokuSquare.narrowest);
    expect(side * 9).toBeLessThanOrEqual(width);
  });

  it("sets the words under the squares at the largest text, also in a wide paper", async () => {
    setLargestText();
    await render(view({ width: 768 }));
    expect(styleOf(squaresOf()[0] as ReturnType<typeof screen.getByText>).width).toBe(sudokuSquare.widest);
  });
});
