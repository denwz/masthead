import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { printedDigit, sudokuAnswers } from "@slowpaper/core";

import { backPageInMemory } from "../back-page/BackPageFixture";
import type { BackPageStore } from "../back-page/BackPageStore";
import { SudokuInPaper } from "./SudokuInPaper";
import { stockOf, textOfAsset } from "../back-page/StockFixture";
import { sudokusFrom } from "./Sudokus";

jest.mock("../back-page/BackPageFile", () => ({
  backPageFile: { readSync: () => null, write: async () => undefined },
}));

const sudokus = sudokusFrom(textOfAsset("sudokus.txt"));
const sudoku = sudokus[0] as string;
const answers = sudokuAnswers(sudoku);
const toFill = [...sudoku].flatMap((_, square) => (printedDigit(sudoku, square) === null ? [square] : []));
const [firstEmpty] = toFill as [number];
const nameOf = (square: number): string => `Row ${Math.floor(square / 9) + 1}, column ${(square % 9) + 1}`;
const rightDigit = answers[firstEmpty] as string;
const wrongDigit = rightDigit === "9" ? "1" : "9";

async function print(store: BackPageStore = backPageInMemory(), date = "2027-01-01"): Promise<void> {
  await render(<SudokuInPaper date={date} width={343} store={store} stock={stockOf(sudokus)} />);
}

const press = async (name: string): Promise<void> => {
  await fireEvent.press(screen.getByRole("button", { name }));
};

describe("SudokuInPaper", () => {
  it("says the rule and how to begin, and shows no keys before a square is tapped", async () => {
    await print();
    expect(screen.getByRole("header", { name: "Sudoku" })).toBeOnTheScreen();
    expect(screen.getByText(/^Each row, column and block holds 1 to 9 once\./)).toBeOnTheScreen();
    expect(screen.getByText("Tap a square, then a digit.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "5" })).toBeNull();
  });

  it("puts a digit in the chosen square and takes it out again, and keeps it chosen", async () => {
    const store = backPageInMemory();
    await print(store);
    await press(`${nameOf(firstEmpty)}, empty`);
    await press(rightDigit);
    expect(screen.getByRole("button", { name: `${nameOf(firstEmpty)}, ${rightDigit}` })).toBeSelected();
    expect(store.current().filled.sudoku).toMatchObject({ date: "2027-01-01", showsAnswers: false });
    await press("Delete");
    expect(screen.getByRole("button", { name: `${nameOf(firstEmpty)}, empty` })).toBeSelected();
  });

  it("leaves a printed digit alone", async () => {
    await print();
    const printed = [...sudoku].findIndex((_, square) => printedDigit(sudoku, square) !== null);
    await press(`${nameOf(printed)}, ${answers[printed]}, printed`);
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("marks what is wrong when asked, and takes the mark off once the digit changes", async () => {
    await print();
    await press(`${nameOf(firstEmpty)}, empty`);
    await press(wrongDigit);
    await press("Check");
    expect(screen.getByText("One digit is wrong.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: `${nameOf(firstEmpty)}, ${wrongDigit}, wrong` })).toBeOnTheScreen();
    await press(rightDigit);
    expect(screen.queryByText("One digit is wrong.")).toBeNull();
    await press("Check");
    expect(screen.getByText("Nothing wrong so far.")).toBeOnTheScreen();
  });

  it("shows the answers, and then the reader's own digits again", async () => {
    await print();
    await press(`${nameOf(firstEmpty)}, empty`);
    await press(wrongDigit);
    await press("Show the answers");
    expect(screen.getByText("These are the answers.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: `${nameOf(firstEmpty)}, ${rightDigit}` })).toBeOnTheScreen();
    await press(`${nameOf(firstEmpty)}, ${rightDigit}`);
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    await press("Back to my digits");
    expect(screen.getByRole("button", { name: `${nameOf(firstEmpty)}, ${wrongDigit}` })).toBeOnTheScreen();
  });

  it("is done with the last digit: the keys and the actions go", async () => {
    const store = backPageInMemory();
    const own = [...answers].map((digit, square) => (toFill.includes(square) && square !== firstEmpty ? digit : " "));
    await act(() => store.fill("sudoku", { date: "2027-01-01", letters: own.join(""), showsAnswers: false }));
    await print(store);
    await press(`${nameOf(firstEmpty)}, empty`);
    await press(rightDigit);
    expect(screen.getByText("That’s all of it.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
  });

  it("begins empty the next day", async () => {
    const store = backPageInMemory();
    await act(() => store.fill("sudoku", { date: "2027-01-01", letters: "1".repeat(81), showsAnswers: true }));
    await print(store, "2027-01-02");
    expect(screen.getByText("Tap a square, then a digit.")).toBeOnTheScreen();
  });
});
