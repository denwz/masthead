import { describe, expect, it } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { dayEdition } from "../tokens/Palette";
import { Rule } from "./Rule";

describe("Rule", () => {
  it("draws a double line as two in the tone, with paper between them", async () => {
    const { toJSON } = await render(<Rule weight="double" tone="ink" />);
    const tree = toJSON();
    if (tree === null || Array.isArray(tree)) throw new Error("Rule drew no single line");
    const style = StyleSheet.flatten(tree.props.style);
    expect(style.borderColor).toBe(dayEdition.ink);
    expect(style.backgroundColor).toBeUndefined();
    expect(style.height).toBeGreaterThan(style.borderTopWidth + style.borderBottomWidth);
  });
});
