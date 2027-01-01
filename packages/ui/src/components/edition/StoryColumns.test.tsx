import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { printNightEdition } from "../../testing/NightEdition";
import { columnGap } from "../../tokens/Layout";
import { dayEdition, nightEdition } from "../../tokens/Palette";
import { StoryColumns } from "./StoryColumns";

const columns = [[<Text key="1">First</Text>, <Text key="3">Third</Text>], [<Text key="2">Second</Text>]];

/** The column a story stands in. */
function columnOf(text: string): ReturnType<typeof screen.getByText>["parent"] {
  return screen.getByText(text).parent?.parent?.parent ?? null;
}

describe("StoryColumns", () => {
  it("sets each column from its top, as one group for VoiceOver", async () => {
    await render(<StoryColumns columns={columns} columnWidth={170} />);
    expect(screen.getAllByText(/First|Second|Third/).map((text) => text.props.children)).toEqual([
      "First",
      "Third",
      "Second",
    ]);
    expect(columnOf("First")).toBe(columnOf("Third"));
    expect(columnOf("First")).not.toBe(columnOf("Second"));
    expect(["First", "Second"].map((text) => columnOf(text)?.props.collapsable)).toEqual([false, false]);
  });

  it("gives its columns the width it is told, with the gap and its hairline between them", async () => {
    await render(<StoryColumns columns={columns} columnWidth={170} />);
    const width = StyleSheet.flatten(screen.getByText("Second").parent?.parent?.props.style).width;
    const { marginLeft, paddingLeft, borderLeftWidth, borderLeftColor } = StyleSheet.flatten(
      columnOf("Second")?.props.style,
    );
    expect(width).toBe(170);
    expect(Number(marginLeft) + Number(paddingLeft) + Number(borderLeftWidth)).toBe(columnGap);
    expect(borderLeftColor).toBe(dayEdition.rule);
    expect(columnOf("First")?.props.style).toBeNull();
  });

  it("puts a story across the first columns before the others", async () => {
    await render(
      <StoryColumns
        across={{ story: <Text>Wide</Text>, width: 356 }}
        columns={[[<Text key="1">Next</Text>]]}
        columnWidth={170}
      />,
    );
    const wide = screen.getByText("Wide").parent;
    expect(StyleSheet.flatten(wide?.parent?.props.style).width).toBe(356);
    expect(wide?.props.collapsable).toBe(false);
    expect(StyleSheet.flatten(columnOf("Next")?.props.style).marginLeft).toBe(columnGap / 2);
  });

  it("puts more stories under a wide one, read after those beside it", async () => {
    await render(
      <StoryColumns
        across={{
          story: <Text>Wide</Text>,
          width: 362,
          under: { columns: [[<Text key="1">Left</Text>], [<Text key="2">Right</Text>]], columnWidth: 170 },
        }}
        columns={[[<Text key="1">Beside</Text>]]}
        columnWidth={170}
        gap={22}
      />,
    );
    const besideWide = columnOf("Left")?.parent?.parent;
    expect(StyleSheet.flatten(besideWide?.props.style)).toEqual({ width: 362 });
    // A native view here would be one group, and VoiceOver would read what is under the wide story first.
    expect(besideWide?.props.collapsable).toBeUndefined();
    expect(["Left", "Right", "Beside"].map((text) => columnOf(text)?.props.collapsable)).toEqual([false, false, false]);
    expect(columnOf("Left")?.props.style).toBeNull();
    expect(StyleSheet.flatten(columnOf("Right")?.props.style).marginLeft).toBe(11);
    expect(StyleSheet.flatten(columnOf("Beside")?.props.style).marginLeft).toBe(11);
  });

  it("draws its hairline for the night edition", async () => {
    printNightEdition();
    await render(<StoryColumns columns={columns} columnWidth={170} />);
    expect(StyleSheet.flatten(columnOf("Second")?.props.style).borderLeftColor).toBe(nightEdition.rule);
  });
});
