import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { DidYouKnowView, type DidYouKnowViewProps } from "./DidYouKnowView";

const props: DidYouKnowViewProps = {
  label: "Did you know",
  title: "Three hearts",
  text: "An octopus has three hearts.",
  reason: "For everybody, today",
  writtenBy: "Written by Claude, an AI, from this page:",
  source: { label: "Octopus, Wikipedia", onPress: jest.fn() },
  report: { label: "Something wrong?", onPress: jest.fn() },
  problem: null,
};

describe("DidYouKnowView", () => {
  it("prints the fact with its reason, who wrote it and where it comes from", async () => {
    await render(<DidYouKnowView {...props} />);
    expect(screen.getByRole("header", { name: "Did you know" })).toBeOnTheScreen();
    for (const text of [props.title, props.text, props.reason, props.writtenBy]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByRole("link", { name: "Octopus, Wikipedia" }));
    expect(props.source.onPress).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("link", { name: "Something wrong?" }));
    expect(props.report.onPress).toHaveBeenCalledTimes(1);
  });

  it("says when a link didn't open", async () => {
    await render(<DidYouKnowView {...props} problem="That page didn’t open." />);
    expect(screen.getByText("That page didn’t open.")).toBeOnTheScreen();
  });
});
