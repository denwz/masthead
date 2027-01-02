import { describe, expect, it } from "@jest/globals";
import fixtureJson from "@slowpaper/core/fixtures/EditionBundle.json";
import {
  type EditionBundle,
  headlineWords,
  parseEditionBundle,
  type WordSearch,
  wordSearchOf,
  wordSearchSize,
} from "@slowpaper/core";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { backPageInMemory } from "../back-page/BackPageFixture";
import type { BackPageStore } from "../back-page/BackPageStore";
import { stockOf } from "../back-page/StockFixture";
import { WordSearchInPaper } from "./WordSearchInPaper";

const words = ["ocean", "robot", "garden", "planet", "music", "harvest"];
const lists = { canHide: new Set(words), neverByChance: [], grim: new Set<string>() };

/** A paper of 2 January with these words in its headlines. */
function paperWith(title: string, paperId = "morning-brief"): EditionBundle {
  const parsed = parseEditionBundle(fixtureJson);
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  const fixtureBundle = parsed.bundle;
  const frontPage = fixtureBundle.edition.frontPage
    .slice(0, 1)
    .map((item) => ({ ...item, article: { ...item.article, title } }));
  return {
    ...fixtureBundle,
    date: "2027-01-02",
    paper: { ...fixtureBundle.paper, id: paperId },
    edition: {
      ...fixtureBundle.edition,
      frontPage,
      sections: [],
    },
  };
}

const bundle = paperWith(`A headline of ${words.join(" ")}`);
const search = wordSearchOf(headlineWords(bundle, lists), "2027-01-02 morning-brief", []) as WordSearch;

const print = (store: BackPageStore = backPageInMemory(), paper = bundle) =>
  render(<WordSearchInPaper bundle={paper} width={343} store={store} stock={stockOf(lists)} />);

function squareOf(word: string, at: 0 | -1): RegExp {
  const square = search.words.find((hidden) => hidden.word === word)?.squares.at(at) as number;
  return new RegExp(`^Row ${Math.floor(square / wordSearchSize) + 1}, column ${(square % wordSearchSize) + 1}, `);
}

const press = (name: RegExp | string) => fireEvent.press(screen.getByRole("button", { name }));

async function find(word: string): Promise<void> {
  await press(squareOf(word, 0));
  await press(squareOf(word, -1));
}

describe("WordSearchInPaper", () => {
  it("lists the words from the paper's headlines and says how to begin", async () => {
    await print();
    expect(screen.getByRole("header", { name: "Word search" })).toBeOnTheScreen();
    words.forEach((word) => expect(screen.getByLabelText(word)).toBeOnTheScreen());
    expect(screen.getByText("Tap the first letter of a word, then its last.")).toBeOnTheScreen();
  });

  it("finds a word between its first and last letter, and keeps it", async () => {
    const store = backPageInMemory();
    await print(store);
    await find("OCEAN");
    expect(screen.getByLabelText("ocean, found")).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: /, found$/ })).toHaveLength(5);
    expect(store.current().foundInPaper).toEqual({
      "morning-brief": { letters: search.letters, words: ["OCEAN"], showsAnswers: false },
    });
    await find("OCEAN");
    expect(store.current().foundInPaper["morning-brief"]?.words).toEqual(["OCEAN"]);
  });

  it("begins again at the second square when there is no word between the two, and lets go of a square tapped twice", async () => {
    await print();
    await press(squareOf("OCEAN", 0));
    await press(squareOf("ROBOT", 0));
    expect(screen.getByRole("button", { name: squareOf("ROBOT", 0) })).toBeSelected();
    await press(squareOf("ROBOT", 0));
    expect(screen.queryAllByRole("button", { selected: true })).toEqual([]);
  });

  it("shows where all words are, and then again only what the reader found", async () => {
    await print();
    await find("OCEAN");
    await press("Show the answers");
    expect(screen.getByText("These are the answers.")).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: /, found$/ }).length).toBeGreaterThan(5);
    await press(squareOf("ROBOT", 0));
    expect(screen.queryAllByRole("button", { selected: true })).toEqual([]);
    await press("Back to what I found");
    expect(screen.getAllByRole("button", { name: /, found$/ })).toHaveLength(5);
  });

  it("says when all are found", async () => {
    await print();
    for (const { word } of search.words) {
      await find(word);
    }
    expect(screen.getByText("That’s all of them.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Show the answers" })).toBeNull();
  });

  it("begins anew in another paper, and in one that was printed again the same day", async () => {
    const store = backPageInMemory();
    await print(store);
    await find("OCEAN");
    await press("Show the answers");
    await screen.rerender(
      <WordSearchInPaper
        bundle={paperWith(words.toReversed().join(" "))}
        width={343}
        store={store}
        stock={stockOf(lists)}
      />,
    );
    expect(screen.queryByLabelText(/found$/)).toBeNull();
    expect(screen.getByRole("button", { name: "Show the answers" })).toBeOnTheScreen();
    await screen.rerender(
      <WordSearchInPaper
        bundle={paperWith(words.join(" "), "world-desk")}
        width={343}
        store={store}
        stock={stockOf(lists)}
      />,
    );
    expect(screen.queryByLabelText(/found$/)).toBeNull();
  });

  it("prints nothing when the headlines give fewer than six words", async () => {
    await print(undefined, paperWith("An ocean, a robot and a garden"));
    expect(screen.queryByText("Word search")).toBeNull();
  });
});
