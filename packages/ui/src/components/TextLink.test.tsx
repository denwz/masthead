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

  it("centres every line of a long label when it is centred", async () => {
    await render(<TextLink label="See it at a publisher with a long name" align="centre" onPress={() => undefined} />);
    expect(screen.getByText(/^See it at/)).toHaveStyle({ textAlign: "center" });
  });

  it("lets its label be copied by press and hold only when asked to", async () => {
    await render(<TextLink label="editor@example.com" onPress={() => undefined} copyable />);
    expect(screen.getByText("editor@example.com").props.selectable).toBe(true);
    await render(<TextLink label="Edit this paper" onPress={() => undefined} />);
    expect(screen.getByText("Edit this paper").props.selectable).toBe(false);
  });
});
