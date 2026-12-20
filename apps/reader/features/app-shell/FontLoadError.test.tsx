import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { FontLoadError } from "./FontLoadError";

describe("FontLoadError", () => {
  const error = new Error("Newsreader_700Bold could not be registered");

  it("names the failure and says what to do", async () => {
    await render(<FontLoadError error={error} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The paper’s fonts didn’t load (Newsreader_700Bold could not be registered). Close Slowpaper and open it again.",
    );
  });

  it("uses the system font, not one of the paper's", async () => {
    await render(<FontLoadError error={error} />);
    expect(StyleSheet.flatten(screen.getByRole("alert").props.style).fontFamily).toBeUndefined();
  });
});
