import { afterAll, describe, expect, it, jest } from "@jest/globals";
import type { PaperEdit } from "@slowpaper/core";
import { act, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ownPaperStore } from "../own/OwnPaperStore";
import { applyEdit, beginEditing } from "./EditSession";
import { FieldScreen } from "./FieldScreen";
import { PaperEditorScreen } from "./PaperEditorScreen";
import { SectionEditorScreen } from "./SectionEditorScreen";

jest.mock("../own/OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));
jest.mock("../app-shell/Router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));

const phone = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 0, left: 0, right: 0, bottom: 34 } };

async function show(element: React.JSX.Element): Promise<void> {
  await render(<SafeAreaProvider initialMetrics={phone}>{element}</SafeAreaProvider>);
}

/** Every kind of edit, in an order that fits a copy of The Morning Brief. */
const everyEdit: PaperEdit[] = [
  { kind: "renamePaper", name: "Mine" },
  { kind: "addSection", name: "Space" },
  { kind: "renameSection", sectionId: "space", name: "Space and stars" },
  { kind: "moveSection", sectionId: "space", by: -1 },
  { kind: "setBudget", sectionId: "space", budget: 3 },
  { kind: "addSource", sectionId: "space", sourceId: "noirlab" },
  { kind: "setTrust", sourceId: "noirlab", trust: "trusted" },
  {
    kind: "addFeed",
    sectionId: "space",
    feed: { url: "https://comet.example/rss", name: "Comet", language: null },
  },
  {
    kind: "addSites",
    section: "Turkey",
    feeds: [{ url: "https://vapur.example/rss", name: "Vapur", language: "tr", suggested: true, publisher: "Vapur" }],
  },
  { kind: "setLanguage", sourceId: "feed:https://comet.example/rss", language: "tr" },
  { kind: "addSectionWord", sectionId: "space", word: "comet" },
  { kind: "removeSectionWord", sectionId: "space", word: "comet" },
  { kind: "leaveOutWord", word: "rumours" },
  { kind: "leaveOutSource", sourceId: "futurity" },
  { kind: "bringBack", rule: { kind: "mute_source", sourceId: "futurity" } },
  { kind: "removeSource", sourceId: "noirlab" },
  { kind: "removeSection", sectionId: "space" },
];

const fetchSpy = jest.spyOn(globalThis, "fetch");

afterAll(() => {
  fetchSpy.mockRestore();
});

describe("the editor, before there is a paper", () => {
  it("says there is no paper to edit on every page, rather than a blank one", async () => {
    beginEditing(undefined);
    await show(<PaperEditorScreen />);
    expect(screen.getByText("There’s no paper to edit")).toBeOnTheScreen();
    await show(<SectionEditorScreen sectionId="news" />);
    expect(screen.getByText("There’s no paper to edit")).toBeOnTheScreen();
    await show(<FieldScreen kind="addWord" sectionId="news" />);
    expect(screen.getByText("There’s no paper to edit")).toBeOnTheScreen();
  });
});

describe("editing (Private criterion)", () => {
  it("sends nothing anywhere: every kind of edit stays on the phone", async () => {
    beginEditing("morning-brief");
    await show(<PaperEditorScreen />);
    await show(<SectionEditorScreen sectionId="news" />);
    await show(<FieldScreen kind="leaveOut" sectionId="" />);
    for (const edit of everyEdit) {
      await act(() => applyEdit(edit));
    }
    expect(ownPaperStore.current()?.paper.name).toBe("Mine");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
