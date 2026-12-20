import { describe, expect, it, jest } from "@jest/globals";
import { findStarterPaper, type StarterPaper } from "@slowpaper/core";
import { render, screen } from "@testing-library/react-native";

import HomeRoute from "../../app/index";
import { useChosenPaper } from "./ChosenPaper";

jest.mock("./ChosenPaper", () => ({ useChosenPaper: jest.fn() }));
jest.mock("expo-router", () => {
  const { Text: MockText } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Redirect: ({ href }: { href: string }) => <MockText>{`Redirect to ${href}`}</MockText> };
});
jest.mock("../edition/EditionScreen", () => {
  const { Text: MockText } = jest.requireActual<typeof import("react-native")>("react-native");
  return { EditionScreen: ({ paper }: { paper: StarterPaper }) => <MockText>{`Edition of ${paper.name}`}</MockText> };
});

describe("the app's first screen", () => {
  it("is the shelf until a Paper is chosen", async () => {
    jest.mocked(useChosenPaper).mockReturnValue(null);
    await render(<HomeRoute />);
    expect(screen.getByText("Redirect to /shelf")).toBeOnTheScreen();
  });

  it("is the chosen Paper's Edition from then on", async () => {
    jest.mocked(useChosenPaper).mockReturnValue(findStarterPaper("culture-review"));
    await render(<HomeRoute />);
    expect(screen.getByText("Edition of The Culture Review")).toBeOnTheScreen();
  });
});
