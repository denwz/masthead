import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { PrimaryButton } from "../PrimaryButton";
import { WordTicks } from "./WordTicks";

describe("WordTicks", () => {
  it("is a tick box for each word, and hands over all that are ticked", async () => {
    const onChange = jest.fn();
    const options = [
      { id: "world", label: "World" },
      { id: "arts", label: "Arts" },
    ];
    await render(<WordTicks options={options} ticked={["world"]} onChange={onChange} />);
    expect(screen.getByRole("checkbox", { name: "World", checked: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("checkbox", { name: "Arts", checked: false }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "World" }));
    expect(onChange.mock.calls).toEqual([[["world", "arts"]], [[]]]);
  });
});

describe("PrimaryButton", () => {
  it("doesn't take a tap while it is disabled, and says so", async () => {
    const onPress = jest.fn();
    await render(<PrimaryButton label="Print my paper" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole("button", { name: "Print my paper", disabled: true }));
    expect(onPress).not.toHaveBeenCalled();
  });
});
