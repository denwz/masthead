import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Nameplate } from "./Nameplate";

describe("Nameplate", () => {
  it("makes the box larger than the letters need, and takes that room back around it", async () => {
    await render(<Nameplate paperName="Pazar Sabahı Keyif" size="large" />);
    const name = screen.getByText("Pazar Sabahı Keyif");
    const box = StyleSheet.flatten(name.props.style);
    const around = StyleSheet.flatten(name.parent?.props.style);

    expect(box.paddingHorizontal).toBeGreaterThan(0);
    expect(box.paddingTop).toBeGreaterThan(0);
    expect(around).toEqual({ marginHorizontal: -box.paddingHorizontal, marginTop: -box.paddingTop });
  });
});
