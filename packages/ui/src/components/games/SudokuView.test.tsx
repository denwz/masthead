import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { sudokuSquare, touchTarget } from "../../tokens/Layout";
import { typeRoles } from "../../tokens/TypeRoles";
import { type SudokuSquare, SudokuView, type SudokuViewProps } from "./SudokuView";

const squares: SudokuSquare[] = Array.from({ length: 81 }, (_, square) => ({
  digit: square === 0 ? "7" : square === 1 ? "4" : " ",
  isPrinted: square === 0,
  isCurrent: square === 1,
  isShared: square < 9 && square !== 1,
  isWrong: false,
  accessibilityLabel: `Square ${square}`,
}));

function view(changes: Partial<SudokuViewProps> = {}): React.JSX.Element {
  return (
    <SudokuView
      width={343}
      title="Sudoku"
      note="Each row, column and block holds 1 to 9 once."
      squares={squares}
      current={null}
      checked={null}
      keys={null}
      actions={[]}
      onSquare={jest.fn()}
      {...changes}
    />
  );
}

const styleOf = (node: ReturnType<typeof screen.getByText>): Record<string, unknown> =>
  StyleSheet.flatten(node.props.style);
const squaresOf = (): ReturnType<typeof screen.getAllByRole> => screen.getAllByRole("button", { name: /^Square/ });

describe("SudokuView", () => {
  it("reads its 81 squares row by row, and says which is chosen", async () => {
    const onSquare = jest.fn();
    await render(view({ onSquare }));
    expect(squaresOf().map((square) => square.props.accessibilityLabel)).toEqual(
      squares.map((square) => square.accessibilityLabel),
    );
    expect(squaresOf()[1]).toBeSelected();
    await fireEvent.press(squaresOf()[80] as ReturnType<typeof screen.getByText>);
    expect(onSquare).toHaveBeenCalledWith(80);
  });

  it("sets the reader's own digit in another face than a printed one", async () => {
    await render(view());
    expect(styleOf(screen.getByText("7")).fontFamily).toBe(typeRoles.squareLetter.font);
    expect(styleOf(screen.getByText("4")).fontFamily).toBe(typeRoles.squareOwn.font);
  });

  it.each([288, 343, 768, 1130])("fits in a paper of %d points, with squares of 32 points or more", async (width) => {
    await render(view({ width }));
    const side = Number(styleOf(squaresOf()[0] as ReturnType<typeof screen.getByText>).width);
    expect(side).toBeGreaterThanOrEqual(sudokuSquare.narrowest);
    expect(side * 9).toBeLessThanOrEqual(width);
  });

  it("keeps its digits inside their squares at the largest text", async () => {
    setLargestText();
    await render(view({ width: 288 }));
    const { lineHeight } = styleOf(screen.getByText("7"));
    expect(Number(lineHeight) * 1.3).toBeLessThanOrEqual(32.01);
  });

  it("shows nine digits and Delete while a square is chosen, each 44 points high", async () => {
    const onKey = jest.fn();
    const onDelete = jest.fn();
    await render(view({ keys: { deleteLabel: "Delete", onKey, onDelete } }));
    const keys = screen.getAllByRole("button", { name: /^([1-9]|Delete)$/ });
    expect(keys).toHaveLength(10);
    expect(keys.every((key) => styleOf(key).height === touchTarget)).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "9" }));
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    expect(onKey).toHaveBeenCalledWith("9");
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("says what checking found and what the reader can do", async () => {
    const onPress = jest.fn();
    await render(
      view({ current: "That’s all of it.", checked: "Nothing wrong.", actions: [{ label: "Check", onPress }] }),
    );
    expect(screen.getByText("That’s all of it.")).toBeOnTheScreen();
    expect(screen.getByText("Nothing wrong.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Check" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
