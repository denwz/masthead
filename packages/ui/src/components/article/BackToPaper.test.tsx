import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { BackToPaper } from "./BackToPaper";

describe("BackToPaper", () => {
  it("is a button back to the Paper, set in its name", async () => {
    const onPress = jest.fn();
    await render(<BackToPaper paperName="The Masthead Daily" onPress={onPress} />);

    expect(screen.getByText("The Masthead Daily")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to The Masthead Daily" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
