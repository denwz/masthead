import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { PaperRulesClose, PaperRulesView, type PaperRulesViewProps } from "./PaperRulesView";

const props: PaperRulesViewProps = {
  title: "The Morning Brief’s rules",
  subtitle: "As this paper was printed.",
  sections: [
    { name: "News", budget: "Up to 6 stories", sources: "The Harbour Courier, Valley Post" },
    { name: "Culture", budget: "Up to 1 story", sources: "Lantern Arts" },
  ],
  sharedHeading: "Every section",
  shared: ["At most 2 stories from one source in a section.", "Every source in The Morning Brief counts the same."],
  closing: "Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares.",
};

describe("PaperRulesView", () => {
  it("lists each Section with its budget and sources, then the shared rules, and ends with the closing line", async () => {
    await render(<PaperRulesView {...props} />);

    expect(screen.getByRole("header", { name: "The Morning Brief’s rules" })).toBeOnTheScreen();
    expect(screen.getByLabelText("News. Up to 6 stories")).toBeOnTheScreen();
    expect(screen.getByText("The Harbour Courier, Valley Post")).toBeOnTheScreen();
    expect(screen.getByLabelText("Culture. Up to 1 story")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Every section" })).toBeOnTheScreen();
    expect(screen.getByText("Every source in The Morning Brief counts the same.")).toBeOnTheScreen();
    expect(screen.getByText(props.closing)).toBeOnTheScreen();
  });

  it("closes with a link", async () => {
    const onPress = jest.fn();
    await render(<PaperRulesClose label="Close" onPress={onPress} />);

    await fireEvent.press(screen.getByRole("link", { name: "Close" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
