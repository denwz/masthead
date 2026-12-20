import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setLargestText } from "../../testing/LargeText";
import { WhyLedger, type WhyLedgerProps } from "./WhyLedger";

const props: WhyLedgerProps = {
  heading: "Why is this here?",
  headline: "Coastal towns agree a shared plan to hold back winter storms",
  lines: [
    {
      label: "Section",
      text: "In News, because The Morning Brief’s News section takes stories from The Harbour Courier.",
    },
    { label: "Reported by", text: "3 of the paper’s sources reported it." },
  ],
  closing: "Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares.",
};

describe("WhyLedger", () => {
  it("reads as the heading, the story's headline, one stop per row (label, then words), and the closing line", async () => {
    await render(<WhyLedger {...props} />);

    expect(screen.getByRole("header", { name: "Why is this here?" })).toBeOnTheScreen();
    expect(screen.getByText(props.headline)).toBeOnTheScreen();
    expect(screen.getAllByTestId("why-row").map((row) => row.props.accessibilityLabel)).toEqual([
      "Section. In News, because The Morning Brief’s News section takes stories from The Harbour Courier.",
      "Reported by. 3 of the paper’s sources reported it.",
    ]);
    expect(screen.getByText(props.closing)).toBeOnTheScreen();
  });

  it("never cuts the story's headline short", async () => {
    await render(<WhyLedger {...props} />);

    expect(screen.getByText(props.headline).props.numberOfLines).toBeUndefined();
  });

  it("puts each label beside its words, and above them at the largest text", async () => {
    await render(<WhyLedger {...props} />);
    const [row] = screen.getAllByTestId("why-row");
    expect(StyleSheet.flatten(row?.props.style).flexDirection).toBe("row");

    setLargestText();
    await render(<WhyLedger {...props} />);
    const [stacked] = screen.getAllByTestId("why-row");
    expect(StyleSheet.flatten(stacked?.props.style).flexDirection).toBeUndefined();
  });

  it("makes a line with a way to its rule a button, read with where it leads", async () => {
    const onPress = jest.fn();
    await render(
      <WhyLedger
        {...props}
        lines={[{ label: "Section", text: "In Technology.", change: { label: "Change Technology", onPress } }]}
      />,
    );
    const row = screen.getByRole("button", { name: "Section. In Technology." });
    expect(row.props.accessibilityHint).toBe("Change Technology");
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("links to the Paper's rules when there is a way there, and not otherwise", async () => {
    const onPress = jest.fn();
    await render(<WhyLedger {...props} rulesLink={{ label: "See The Morning Brief’s rules", onPress }} />);
    await fireEvent.press(screen.getByRole("link", { name: "See The Morning Brief’s rules" }));
    expect(onPress).toHaveBeenCalledTimes(1);

    await render(<WhyLedger {...props} />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
