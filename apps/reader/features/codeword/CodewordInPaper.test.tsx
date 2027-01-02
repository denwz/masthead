import { describe, expect, it } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { backPageInMemory } from "../back-page/BackPageFixture";
import type { BackPageStore } from "../back-page/BackPageStore";
import { stockOf } from "../back-page/StockFixture";
import { CodewordInPaper } from "./CodewordInPaper";

/** TEA across and TEN down: E is 1 and printed, T is 2, N is 3 and A is 4. */
const codeword = `TEA######E########N########${"#".repeat(54)} ETNA E`;
const t = "Row 1, column 1, number 2";
const a = "Row 1, column 3, number 4";

async function print(store: BackPageStore = backPageInMemory(), date = "2027-01-01"): Promise<void> {
  await render(<CodewordInPaper date={date} width={343} store={store} stock={stockOf([codeword])} />);
}

const press = async (name: string): Promise<void> => {
  await fireEvent.press(screen.getByRole("button", { name }));
};

describe("CodewordInPaper", () => {
  it("says the rule and how to begin, with the printed letter everywhere its number stands", async () => {
    await print();
    expect(screen.getByRole("header", { name: "Codeword" })).toBeOnTheScreen();
    expect(screen.getByText(/^A crossword without clues\. Each number is one letter/)).toBeOnTheScreen();
    expect(screen.getByText("Tap a square, then a letter.")).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: /number 1, E, printed$/ })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("puts a letter in every square of the number, and takes it out again", async () => {
    const store = backPageInMemory();
    await print(store);
    await press(`${a}, empty`);
    await press("N");
    expect(screen.getByRole("button", { name: `${a}, N` })).toBeSelected();
    expect(store.current().filled.codeword).toEqual({ date: "2027-01-01", letters: "E  N", showsAnswers: false });
    await press("Delete");
    expect(screen.getByRole("button", { name: `${a}, empty` })).toBeOnTheScreen();
  });

  it("says which letters have a number, and moves one that is put at another", async () => {
    await print();
    await press(`${a}, empty`);
    await press("T");
    await press(`${t}, empty`);
    await press("T, used");
    expect(screen.getByRole("button", { name: `${t}, T` })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: `${a}, empty` })).toBeOnTheScreen();
  });

  it("leaves a printed letter alone", async () => {
    await print();
    await press("Row 1, column 2, number 1, E, printed");
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("marks what is wrong when asked, and takes the mark off once the letter changes", async () => {
    await print();
    await press(`${a}, empty`);
    await press("X");
    await press("Check");
    expect(screen.getByText("One letter is wrong.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: `${a}, X, wrong` })).toBeOnTheScreen();
    await press("A");
    expect(screen.queryByText("One letter is wrong.")).toBeNull();
    await press("Check");
    expect(screen.getByText("Nothing wrong so far.")).toBeOnTheScreen();
  });

  it("shows the answers, and then the reader's own letters again", async () => {
    await print();
    await press(`${a}, empty`);
    await press("X");
    await press("Show the answers");
    expect(screen.getByText("These are the answers.")).toBeOnTheScreen();
    await press(`${t}, T`);
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    await press("Back to my letters");
    expect(screen.getByRole("button", { name: `${a}, X` })).toBeOnTheScreen();
  });

  it("is done with the last letter: the keys and the actions go", async () => {
    const store = backPageInMemory();
    await act(() => store.fill("codeword", { date: "2027-01-01", letters: "ETN ", showsAnswers: false }));
    await print(store);
    await press(`${a}, empty`);
    await press("A");
    expect(screen.getByText("That’s all of it.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
  });

  it("begins empty the next day", async () => {
    const store = backPageInMemory();
    await act(() => store.fill("codeword", { date: "2027-01-01", letters: "ETNA", showsAnswers: true }));
    await print(store, "2027-01-02");
    expect(screen.getByText("Tap a square, then a letter.")).toBeOnTheScreen();
  });
});
