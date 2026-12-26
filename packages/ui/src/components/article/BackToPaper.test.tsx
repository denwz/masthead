import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { resolveTypeRole } from "../../tokens/TypeRoles";
import { BackToPaper } from "./BackToPaper";

describe("BackToPaper", () => {
  it("is a button back to the Paper, set in its name", async () => {
    const onPress = jest.fn();
    await render(<BackToPaper paperName="The Masthead Daily" onPress={onPress} />);

    expect(screen.getByText("The Masthead Daily")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to The Masthead Daily" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("prints a name the blackletter can't set whole in the headline face", async () => {
    await render(<BackToPaper paperName="Işığın Şehri" onPress={jest.fn()} />);
    expect(StyleSheet.flatten(screen.getByText("Işığın Şehri").props.style)).toMatchObject({
      fontFamily: resolveTypeRole("mastheadPlainSmall").style.fontFamily,
    });
  });
});
