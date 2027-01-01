import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { TickRow } from "./TickRow";

describe("TickRow", () => {
  it("is one tick box to VoiceOver, with its words, and turns over when tapped", async () => {
    const onChange = jest.fn();
    await render(<TickRow title="Havenpost" aside="Dutch" detail="Regional" ticked={false} onChange={onChange} />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Havenpost. Dutch. Regional", checked: false }));
    await render(<TickRow title="Havenpost" ticked onChange={onChange} />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Havenpost", checked: true }));
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });
});
