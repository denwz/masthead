import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { printNightEdition } from "../testing/NightEdition";
import { PaperGrain } from "./PaperGrain";

function tile(): unknown {
  return screen.getByTestId("paper-grain", { includeHiddenElements: true }).props.source;
}

describe("PaperGrain", () => {
  it("repeats a tile of its own by day and by night, which VoiceOver skips", async () => {
    const { unmount } = await render(<PaperGrain />);
    const day = tile();
    const grain = screen.getByTestId("paper-grain", { includeHiddenElements: true });
    expect(grain.props.resizeMode).toBe("repeat");
    expect(screen.queryByTestId("paper-grain")).toBeNull();
    await unmount();

    printNightEdition();
    await render(<PaperGrain />);
    expect(tile()).not.toEqual(day);
  });
});
