import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { smallPictureSize } from "../../tokens/Layout";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { ImageWell } from "./ImageWell";

describe("ImageWell", () => {
  it("is a 3:2 block in the image wash", async () => {
    await render(<ImageWell accessibilityLabel="Harbour wall" />);
    const style = StyleSheet.flatten(screen.getByRole("image", { name: "Harbour wall" }).props.style);

    expect(style.aspectRatio).toBeCloseTo(3 / 2);
    expect(style.backgroundColor).toBe(dayEdition.imageWash);
  });

  it("is a small square beside a story's text", async () => {
    await render(<ImageWell small accessibilityLabel="Harbour wall" />);
    const style = StyleSheet.flatten(screen.getByRole("image", { name: "Harbour wall" }).props.style);
    expect(style).toMatchObject({ width: smallPictureSize, height: smallPictureSize });
  });

  it("uses the night wash in the night edition", async () => {
    printNightEdition();
    await render(<ImageWell accessibilityLabel="Harbour wall" />);
    expect(StyleSheet.flatten(screen.getByRole("image").props.style).backgroundColor).toBe(nightEdition.imageWash);
  });

  it("draws the picture it is given over the wash", async () => {
    await render(
      <ImageWell>
        <View testID="picture" />
      </ImageWell>,
    );
    expect(screen.getByTestId("picture", { includeHiddenElements: true })).toBeTruthy();
  });

  it("is hidden from VoiceOver without a label", async () => {
    await render(<ImageWell />);
    expect(screen.queryByRole("image")).toBeNull();
  });
});
