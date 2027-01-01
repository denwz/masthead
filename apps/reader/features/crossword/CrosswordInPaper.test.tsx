import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { CrosswordInPaper, hasCrossword } from "./CrosswordInPaper";
import { type CrosswordStore, crosswordStoreFrom } from "./CrosswordStore";

jest.mock("./CrosswordFile", () => ({ crosswordFile: { readSync: () => null, write: async () => undefined } }));

const first = "2027-01-02";
const second = "2027-01-09";

function emptyStore(): CrosswordStore {
  return crosswordStoreFrom({ readSync: () => null, write: async () => undefined }, jest.fn());
}

async function print(store: CrosswordStore = emptyStore(), date = first): Promise<void> {
  await render(<CrosswordInPaper date={date} width={343} store={store} />);
}

const press = async (name: string | RegExp): Promise<void> => {
  await fireEvent.press(screen.getByRole("button", { name }));
};

async function type(letters: string): Promise<void> {
  for (const letter of letters) {
    await fireEvent.press(screen.getByRole("button", { name: letter }));
  }
}

describe("hasCrossword", () => {
  it("is true for a Saturday's paper with a crossword left, unless the reader turned it off", () => {
    expect(hasCrossword(first, true)).toBe(true);
    expect(hasCrossword(first, false)).toBe(false);
    expect(hasCrossword("2027-01-04", true)).toBe(false);
    expect(hasCrossword("2028-01-01", true)).toBe(false);
  });
});

describe("CrosswordInPaper", () => {
  it("says who wrote the clues and how to begin", async () => {
    await print();
    expect(screen.getByRole("header", { name: "The Saturday crossword" })).toBeOnTheScreen();
    expect(screen.getByText(/^Clues written by Claude, an AI\./)).toBeOnTheScreen();
    expect(screen.getByText("Tap a square, then a letter.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Q" })).toBeNull();
  });

  it("fills a word from the square that was tapped, and goes on to the next clue", async () => {
    await print();
    await press("Row 1, column 2, number 1, empty");
    expect(screen.getByText("1 across. Settle the bill")).toBeOnTheScreen();
    await type("PAY");
    expect(screen.getByRole("button", { name: "Row 1, column 3, number 2, A" })).toBeOnTheScreen();
    expect(screen.getByText("4 across. Very fast")).toBeOnTheScreen();
  });

  it("turns to the word down on a second tap, and opens a word from its clue", async () => {
    await print();
    await press("Row 1, column 2, number 1, empty");
    await press("Row 1, column 2, number 1, empty");
    expect(screen.getByText("1 down. You’re reading one")).toBeOnTheScreen();
    await press("3. Give way");
    expect(screen.getByText("3 down. Give way")).toBeOnTheScreen();
  });

  it("marks what is wrong when asked, and takes the mark off once the letter changes", async () => {
    await print();
    await press("Row 1, column 2, number 1, empty");
    await type("PAX");
    await press("Check");
    expect(screen.getByText("One letter is wrong.")).toBeOnTheScreen();
    await press("Row 1, column 4, number 3, X, wrong");
    await type("Y");
    expect(screen.getByRole("button", { name: "Row 1, column 4, number 3, Y" })).toBeOnTheScreen();
    expect(screen.queryByText("One letter is wrong.")).toBeNull();
    await press("Check");
    expect(screen.getByText("Nothing wrong so far.")).toBeOnTheScreen();
  });

  it("shows the answers and gives the reader's own letters back", async () => {
    await print();
    await press("Row 1, column 2, number 1, empty");
    await type("Z");
    await press("Show the answers");
    expect(screen.getByText("These are the answers.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Row 2, column 1, number 4, R" })).toBeOnTheScreen();
    await press("Back to my letters");
    expect(screen.getByRole("button", { name: "Row 1, column 2, number 1, Z" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Row 2, column 1, number 4, empty" })).toBeOnTheScreen();
  });

  it("ends without a prize or a next one when every letter is right", async () => {
    await print();
    await press("Row 1, column 2, number 1, empty");
    await type("PAYRAPIDUPPERBELLYRED");
    expect(screen.getByText("That’s all of it.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Q" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
  });

  it("keeps the letters for this crossword and starts the next one empty, over last week's answers", async () => {
    const store = emptyStore();
    await print(store);
    await press("Row 1, column 2, number 1, empty");
    await type("PAY");
    await screen.unmount();
    await print(store);
    expect(screen.getByRole("button", { name: "Row 1, column 2, number 1, P" })).toBeOnTheScreen();
    expect(screen.queryByText("Last Saturday’s answers")).toBeNull();
    await screen.rerender(<CrosswordInPaper date={second} width={343} store={store} />);
    expect(screen.getByRole("button", { name: "Row 1, column 2, number 1, empty" })).toBeOnTheScreen();
    expect(screen.getByText("Across: 1 pay, 4 rapid, 6 upper, 7 belly, 8 red.")).toBeOnTheScreen();
  });
});
