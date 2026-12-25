import { describe, expect, it, jest } from "@jest/globals";
import { findStarterPaper, type StarterPaper } from "@slowpaper/core";
import { render, screen } from "@testing-library/react-native";

import HomeRoute from "../../app/index";
import ShelfRoute from "../../app/shelf";
import { useLocalSearchParams } from "../app-shell/Router";
import { useChosenPaper } from "./ChosenPaper";

jest.mock("./ChosenPaper", () => ({ useChosenPaper: jest.fn() }));
jest.mock("../app-shell/Router", () => {
  const { Text: MockText } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    Redirect: ({ href }: { href: string }) => <MockText>{`Redirect to ${href}`}</MockText>,
    useLocalSearchParams: jest.fn(() => ({})),
  };
});
jest.mock("./ShelfScreen", () => {
  const { Text: MockText } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ShelfScreen: ({ fromEdition }: { fromEdition: boolean }) => (
      <MockText>{fromEdition ? "Shelf from the Edition" : "Shelf on first launch"}</MockText>
    ),
  };
});
jest.mock("../edition/EditionScreen", () => {
  const { Text: MockText } = jest.requireActual<typeof import("react-native")>("react-native");
  return { EditionScreen: ({ paper }: { paper: StarterPaper }) => <MockText>{`Edition of ${paper.name}`}</MockText> };
});

describe("the app's first screen", () => {
  it("is the shelf itself until a Paper is chosen, with no move to another screen (spec 012, item 5)", async () => {
    jest.mocked(useChosenPaper).mockReturnValue(null);
    await render(<HomeRoute />);
    expect(screen.getByText("Shelf on first launch")).toBeOnTheScreen();
  });

  it("turns into the Edition when a Paper is picked from it", async () => {
    jest.mocked(useChosenPaper).mockReturnValue(null);
    const { rerender } = await render(<HomeRoute />);
    jest.mocked(useChosenPaper).mockReturnValue(findStarterPaper("world-desk"));
    await rerender(<HomeRoute />);
    expect(screen.getByText("Edition of The World Desk")).toBeOnTheScreen();
    expect(screen.queryByText("Shelf on first launch")).toBeNull();
  });

  it("is the chosen Paper's Edition from then on", async () => {
    jest.mocked(useChosenPaper).mockReturnValue(findStarterPaper("culture-review"));
    await render(<HomeRoute />);
    expect(screen.getByText("Edition of The Culture Review")).toBeOnTheScreen();
  });
});

describe("the shelf's own screen", () => {
  it("opens from the end of an Edition", async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ from: "edition" });
    await render(<ShelfRoute />);
    expect(screen.getByText("Shelf from the Edition")).toBeOnTheScreen();
  });

  it("gives way to the first screen when opened any other way", async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({});
    await render(<ShelfRoute />);
    expect(screen.getByText("Redirect to /")).toBeOnTheScreen();
  });
});
