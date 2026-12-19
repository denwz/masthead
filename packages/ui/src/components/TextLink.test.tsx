import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { TextLink } from "./TextLink";

describe("TextLink", () => {
  it("is a link that answers a tap", async () => {
    const onPress = jest.fn();
    await render(<TextLink label="See The Morning Brief’s rules" onPress={onPress} />);

    await fireEvent.press(screen.getByRole("link", { name: "See The Morning Brief’s rules" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
