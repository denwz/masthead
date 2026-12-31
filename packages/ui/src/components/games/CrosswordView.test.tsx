import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { crosswordSquare, touchTarget } from "../../tokens/Layout";
import { CrosswordView, type CrosswordViewProps } from "./CrosswordView";

const square = {
  letter: " ",
  number: null,
  isCurrent: false,
  isInWord: false,
  isWrong: false,
  accessibilityLabel: "Row 1, column 1, empty",
};

function view(changes: Partial<CrosswordViewProps> = {}): React.JSX.Element {
  return (
    <CrosswordView
      width={343}
      title="The Saturday crossword"
      note="Clues written by Claude, an AI."
      columns={2}
      squares={[
        { ...square, letter: "A", number: 1, isCurrent: true, accessibilityLabel: "Row 1, column 1, number 1, A" },
        { ...square, isWrong: true, accessibilityLabel: "Row 1, column 2, wrong" },
        { ...square, accessibilityLabel: "Row 2, column 1, empty" },
        null,
      ]}
      current="1 across. Not off"
      checked={null}
      keys={null}
      actions={[]}
      clues={[{ title: "Across", clues: [{ key: "ON", text: "1. Not off", isCurrent: true }] }]}
      answersBefore={null}
      onSquare={jest.fn()}
      onClue={jest.fn()}
      {...changes}
    />
  );
}

const keysOf = (): ReturnType<typeof screen.getAllByRole> =>
  screen.getAllByRole("button", { name: /^([A-Z]|Delete)$/ });
const styleOf = (node: ReturnType<typeof screen.getByText>): Record<string, unknown> =>
  StyleSheet.flatten(node.props.style);

describe("CrosswordView", () => {
  it("reads every square but the black ones, and says which is chosen", async () => {
    const onSquare = jest.fn();
    await render(view({ onSquare }));
    const squares = screen.getAllByRole("button", { name: /^Row/ });
    expect(squares).toHaveLength(3);
    expect(squares[0]).toBeSelected();
    expect(squares[2]).not.toBeSelected();
    await fireEvent.press(squares[2] as (typeof squares)[number]);
    expect(onSquare).toHaveBeenCalledWith(2);
  });

  it("strikes a wrong letter through, so that it shows without colour", async () => {
    await render(view());
    expect(within(screen.getByRole("button", { name: /wrong/ })).getByTestId("wrong-letter")).toBeOnTheScreen();
    expect(screen.getAllByTestId("wrong-letter")).toHaveLength(1);
  });

  it("shows its keys only while a square is chosen, each of them 44 points high", async () => {
    const onLetter = jest.fn();
    const onDelete = jest.fn();
    await render(view());
    expect(screen.queryByRole("button", { name: "Q" })).toBeNull();
    await screen.rerender(view({ keys: { deleteLabel: "Delete", onLetter, onDelete } }));
    expect(keysOf()).toHaveLength(27);
    expect(keysOf().every((key) => styleOf(key).height === touchTarget)).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Q" }));
    expect(onLetter).toHaveBeenCalledWith("Q");
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("opens the word of a clue, and prints what checking found", async () => {
    const onClue = jest.fn();
    await render(view({ onClue, checked: "One letter is wrong." }));
    await fireEvent.press(screen.getByRole("button", { name: "1. Not off" }));
    expect(onClue).toHaveBeenCalledWith("ON");
    expect(screen.getByText("One letter is wrong.")).toBeOnTheScreen();
  });

  it("keeps five squares between the margins of the smallest iPhone, at least 32 points wide", async () => {
    const five = Array.from({ length: 5 }, (_, at) => ({ ...square, accessibilityLabel: `Row 1, column ${at + 1}` }));
    await render(view({ width: 288, columns: 5, squares: five }));
    const widths = screen.getAllByRole("button", { name: /^Row/ }).map((node) => styleOf(node).width as number);
    expect(widths.every((width) => width >= crosswordSquare.narrowest)).toBe(true);
    expect(widths.reduce((sum, width) => sum + width, 0)).toBeLessThanOrEqual(288);
  });

  it("puts the clues beside the squares on a wide page, and under them at the largest text", async () => {
    const clueWidth = (): unknown => {
      const beside = screen.getByRole("header", { name: "Across" }).parent?.parent;
      return StyleSheet.flatten(beside?.props.style)?.width;
    };
    await render(view({ width: 700 }));
    expect(clueWidth()).toBeLessThan(350);
    setLargestText();
    await screen.rerender(view({ width: 700 }));
    expect(clueWidth()).toBeUndefined();
  });
});
