import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { sudokuSquare, touchTarget } from "../../tokens/Layout";
import { typeRoles } from "../../tokens/TypeRoles";
import { CodewordView, type CodewordViewProps } from "./CodewordView";

const squares: CodewordViewProps["squares"] = Array.from({ length: 81 }, (_, square) =>
  square === 80
    ? null
    : {
        letter: square === 0 ? "E" : " ",
        number: 1 + (square % 22),
        isCurrent: square === 1,
        isInWord: square % 22 === 1,
        isWrong: false,
        accessibilityLabel: `Square ${square}`,
      },
);

function view(changes: Partial<CodewordViewProps> = {}): React.JSX.Element {
  return (
    <CodewordView
      width={343}
      title="Codeword"
      note="Each number is one letter."
      columns={9}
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

describe("CodewordView", () => {
  it("reads every square but the black ones, and says which is chosen", async () => {
    const onSquare = jest.fn();
    await render(view({ onSquare }));
    expect(squaresOf()).toHaveLength(80);
    expect(squaresOf()[1]).toBeSelected();
    await fireEvent.press(squaresOf()[79] as ReturnType<typeof screen.getByText>);
    expect(onSquare).toHaveBeenCalledWith(79);
  });

  it.each([288, 343, 768, 1130])("fits in a paper of %d points, with squares of 32 points or more", async (width) => {
    await render(view({ width }));
    const side = Number(styleOf(squaresOf()[0] as ReturnType<typeof screen.getByText>).width);
    expect(side).toBeGreaterThanOrEqual(sudokuSquare.narrowest);
    expect(side * 9).toBeLessThanOrEqual(width);
  });

  it("keeps its letters in their squares, under the numbers, at the largest text", async () => {
    setLargestText();
    await render(view({ width: 288 }));
    const { lineHeight } = styleOf(screen.getByText("E"));
    expect((Number(lineHeight) + 0.7 * (typeRoles.squareNumber.lineHeight ?? 0)) * 1.3).toBeLessThanOrEqual(32.01);
  });

  it("shows the alphabet while a square is chosen, and says which letters are used", async () => {
    const onKey = jest.fn();
    const used = { keys: "E", label: (key: string) => `${key}, used` };
    await render(view({ keys: { deleteLabel: "Delete", used, onKey, onDelete: jest.fn() } }));
    const keys = screen.getAllByRole("button", { name: /^([A-Z]|Delete|E, used)$/ });
    expect(keys).toHaveLength(27);
    expect(keys.every((key) => styleOf(key).height === touchTarget)).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "E, used" }));
    expect(onKey).toHaveBeenCalledWith("E");
  });

  it("says what checking found and what the reader can do", async () => {
    await render(
      view({
        current: "That’s all of it.",
        checked: "Nothing wrong.",
        actions: [{ label: "Check", onPress: jest.fn() }],
      }),
    );
    expect(screen.getByText("That’s all of it.")).toBeOnTheScreen();
    expect(screen.getByText("Nothing wrong.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Check" })).toBeOnTheScreen();
  });
});
