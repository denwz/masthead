import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, useWindowDimensions } from "react-native";

import { resolveTypeRole } from "../../tokens/TypeRoles";
import { DayAhead } from "./DayAhead";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions");
const windowDimensions = jest.mocked(useWindowDimensions);

const entries = [
  { time: "All day", title: "Ada’s birthday" },
  { time: "09:30", title: "Dentist" },
];
const empty = "Nothing in your calendar today.";

describe("DayAhead", () => {
  beforeEach(() => {
    windowDimensions.mockReturnValue({ width: 402, height: 874, scale: 3, fontScale: 1 });
  });

  it("reads each appointment out as one line, in order, under a header", async () => {
    await render(<DayAhead heading="Your day" entries={entries} empty={empty} />);
    expect(screen.getByRole("header", { name: "Your day" })).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/, /).map((entry) => entry.props.accessibilityLabel)).toEqual([
      "All day, Ada’s birthday",
      "09:30, Dentist",
    ]);
    expect(screen.queryByText(empty)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  describe("with the weather", () => {
    const onOpenSources = jest.fn();
    const weather = {
      line: "4° to 9°.",
      mark: "Weather",
      markLabel: "Apple Weather, other data sources",
      onOpenSources,
    };

    it("puts it above the appointments, with a mark that opens its sources", async () => {
      await render(<DayAhead heading="Your day" weather={weather} entries={entries} empty={empty} />);
      const texts = screen.getAllByText(/./).map(({ props }) => props.children);
      expect(texts.slice(0, 4)).toEqual(["Your day", "Weather", "4° to 9°.", "All day"]);
      await fireEvent.press(screen.getByRole("link", { name: "Apple Weather, other data sources" }));
      expect(onOpenSources).toHaveBeenCalledTimes(1);
    });

    it("keeps its line free, unseen and unread, until the forecast is there", async () => {
      await render(<DayAhead heading="Your day" weather={{ ...weather, isOnItsWay: true }} entries={[]} />);
      expect(screen.queryByRole("link")).toBeNull();
      const mark = screen.getByText("Weather", { includeHiddenElements: true });
      expect(StyleSheet.flatten(mark.parent?.props.style)).toMatchObject({ opacity: 0 });
    });

    it("says why the sources didn't open", async () => {
      await render(<DayAhead heading="Your day" weather={{ ...weather, notice: "You’re offline." }} entries={[]} />);
      expect(screen.getByText("You’re offline.")).toBeOnTheScreen();
    });
  });

  it("says so when there is nothing", async () => {
    await render(<DayAhead heading="Your day" entries={[]} empty={empty} />);
    expect(screen.getByText(empty)).toBeOnTheScreen();
  });

  it("shows the rest on a tap", async () => {
    const onPress = jest.fn();
    await render(
      <DayAhead heading="Your day" entries={entries} empty={empty} more={{ label: "and 5 more", onPress }} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "and 5 more" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("beside the news has a larger heading, and gives a long title a second line", async () => {
    windowDimensions.mockReturnValue({ width: 1210, height: 834, scale: 2, fontScale: 1 });
    await render(<DayAhead heading="Your day" entries={entries} empty={empty} isBesideNews />);
    const heading = screen.getByRole("header", { name: "Your day" });
    expect(StyleSheet.flatten(heading.props.style)).toMatchObject(resolveTypeRole("sectionTitle").style);
    expect(screen.getByText("Dentist").props.numberOfLines).toBe(2);
  });

  it("puts the title under its time and lets it run on at the largest text", async () => {
    windowDimensions.mockReturnValue({ width: 402, height: 874, scale: 3, fontScale: 3.1 });
    await render(<DayAhead heading="Your day" entries={entries} empty={empty} />);
    expect(screen.getByText("Dentist").props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(screen.getByLabelText("09:30, Dentist").props.style)?.flexDirection).toBeUndefined();
  });
});
