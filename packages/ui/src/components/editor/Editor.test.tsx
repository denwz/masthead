import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, useWindowDimensions } from "react-native";

import { typeRoles } from "../../tokens/TypeRoles";
import { singleColumnFontScale } from "../../tokens/Layout";
import { TextLink } from "../TextLink";
import { EditorField, EditorHeading, EditorRow, Stepper, WordChoice } from "./Editor";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 })),
}));
const windowDimensions = useWindowDimensions as jest.MockedFunction<typeof useWindowDimensions>;

function atFontScale(fontScale: number): void {
  windowDimensions.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
}

describe("EditorHeading", () => {
  it("is a header", async () => {
    await render(<EditorHeading title="Sections" />);
    expect(screen.getByRole("header", { name: "Sections" })).toBeOnTheScreen();
  });
});

describe("EditorRow", () => {
  it("opens what it names, reading its title, aside and detail as one", async () => {
    atFontScale(1);
    const onPress = jest.fn();
    await render(
      <EditorRow
        title="Technology"
        size="section"
        aside="Up to 5 stories"
        detail="Meridian Weekly, Gridline"
        onPress={onPress}
      />,
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Technology. Up to 5 stories. Meridian Weekly, Gridline" }),
    );
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("offers its action as a button of its own, named for what it acts on", async () => {
    const onPress = jest.fn();
    await render(
      <EditorRow
        title="“solar”"
        action={{ label: "Remove", accessibilityLabel: "Remove “solar”", onPress }}
        testID="row"
      />,
    );
    expect(screen.queryByRole("button", { name: "“solar”" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Remove “solar”" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("puts the action under the text at the largest sizes", async () => {
    atFontScale(singleColumnFontScale);
    await render(
      <EditorRow title="Touchline Weekly" action={{ label: "Bring back", onPress: () => undefined }} testID="row" />,
    );
    expect(screen.getByTestId("row")).toHaveStyle({ flexDirection: "column" });
    atFontScale(1);
  });
});

describe("WordChoice", () => {
  it("is a radio group with the chosen word selected, and chooses another on a tap", async () => {
    const onChoose = jest.fn();
    await render(
      <WordChoice
        accessibilityLabel="Trust in Gridline"
        options={[
          { value: "trusted", label: "Trusted" },
          { value: "normal", label: "Normal" },
        ]}
        chosen="normal"
        onChoose={onChoose}
      />,
    );
    expect(screen.getByLabelText("Trust in Gridline")).toHaveProp("accessibilityRole", "radiogroup");
    expect(screen.getByRole("radio", { name: "Normal" })).toBeSelected();
    expect(screen.getByRole("radio", { name: "Trusted" })).not.toBeSelected();
    await fireEvent.press(screen.getByRole("radio", { name: "Trusted" }));
    expect(onChoose).toHaveBeenCalledWith("trusted");
  });
});

describe("Stepper", () => {
  const props = { label: "Up to 5 stories", min: 1, max: 10, fewerLabel: "Fewer stories", moreLabel: "More stories" };

  it("steps down and up, and goes no further than its ends", async () => {
    const onChange = jest.fn();
    await render(<Stepper {...props} value={5} onChange={onChange} />);
    await fireEvent.press(screen.getByRole("button", { name: "Fewer stories" }));
    await fireEvent.press(screen.getByRole("button", { name: "More stories" }));
    expect(onChange.mock.calls).toEqual([[4], [6]]);

    await render(<Stepper {...props} value={10} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "More stories" })).toBeDisabled();
  });

  it("adjusts with VoiceOver's swipes, within its ends", async () => {
    const onChange = jest.fn();
    await render(<Stepper {...props} label="Up to 1 story" value={1} onChange={onChange} />);
    const adjustable = screen.getByRole("adjustable", { name: "Up to 1 story" });
    await fireEvent(adjustable, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    await fireEvent(adjustable, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    expect(onChange.mock.calls).toEqual([[2]]);
  });
});

describe("EditorField", () => {
  it("passes on what is typed and the return key", async () => {
    const onChangeText = jest.fn();
    const onSubmit = jest.fn();
    await render(<EditorField label="Section name" value="" onChangeText={onChangeText} onSubmit={onSubmit} />);
    const field = screen.getByLabelText("Section name");
    await fireEvent.changeText(field, "Space");
    await fireEvent(field, "submitEditing");
    expect(onChangeText).toHaveBeenCalledWith("Space");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("gives its line the height of the font, so iOS shows whole letters at the largest text", async () => {
    await render(<EditorField label="Section name" value="" onChangeText={jest.fn()} onSubmit={jest.fn()} />);
    const style = StyleSheet.flatten(screen.getByLabelText("Section name").props.style);
    expect(style.fontSize).toBe(typeRoles.body.size);
    expect(style.lineHeight).toBeUndefined();
  });
});

describe("TextLink", () => {
  it("can be a button in ink, for an action that takes something away", async () => {
    await render(<TextLink label="Remove Technology" tone="ink" role="button" onPress={() => undefined} />);
    expect(screen.getByRole("button", { name: "Remove Technology" })).toBeOnTheScreen();
  });
});
