import { describe, expect, it, jest } from "@jest/globals";
import { findStarterPaper, type StarterPaper } from "@slowpaper/core";
import { render, screen } from "@testing-library/react-native";

import HomeRoute from "../../app/index";
import { useChosenPaper } from "./ChosenPaper";

jest.mock("./ChosenPaper", () => ({ useChosenPaper: jest.fn() }));
jest.mock("../first-paper/FirstPaperScreen", () => {
  const { Text: MockText } = jest.requireActual<typeof import("react-native")>("react-native");
  return { FirstPaperScreen: () => <MockText>The first page</MockText> };
});
jest.mock("../edition/EditionScreen", () => {
  const { Text: MockText } = jest.requireActual<typeof import("react-native")>("react-native");
  return { EditionScreen: ({ paper }: { paper: StarterPaper }) => <MockText>{`Edition of ${paper.name}`}</MockText> };
});

describe("the app's first screen", () => {
  it("is a new reader's first page itself, with no move to another screen (spec 012, item 5; spec 021, step 6)", async () => {
    jest.mocked(useChosenPaper).mockReturnValue(null);
    await render(<HomeRoute />);
    expect(screen.getByText("The first page")).toBeOnTheScreen();
  });

  it("turns into the Edition once there is a Paper", async () => {
    jest.mocked(useChosenPaper).mockReturnValue(null);
    const { rerender } = await render(<HomeRoute />);
    jest.mocked(useChosenPaper).mockReturnValue(findStarterPaper("world-desk"));
    await rerender(<HomeRoute />);
    expect(screen.getByText("Edition of The World Desk")).toBeOnTheScreen();
    expect(screen.queryByText("The first page")).toBeNull();
  });

  it("is the chosen Paper's Edition from then on", async () => {
    jest.mocked(useChosenPaper).mockReturnValue(findStarterPaper("culture-review"));
    await render(<HomeRoute />);
    expect(screen.getByText("Edition of The Culture Review")).toBeOnTheScreen();
  });
});
