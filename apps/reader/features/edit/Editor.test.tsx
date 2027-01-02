import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  containsPhrase,
  editPaper,
  feedSourceId,
  findStarterPaper,
  ownPaperFrom,
  type PaperEdit,
  parseEditionBundle,
  type StarterPaper,
  starterPapers,
} from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { ownPaperStoreFrom, PaperNotSaved } from "../own/OwnPaperStore";
import { chosenPaperFrom } from "../shelf/ChosenPaper";
import { AddSource } from "./AddSourceScreen";
import { rememberEdition } from "../edition/CurrentEdition";
import { forgetCatalogue, knownNames, loadCatalogue, sitesThatDeclined } from "./Catalogue";
import { applyEdit, beginEditing, editingFrom, finishEditing, makeEdit } from "./EditSession";
import { budgetLabel, printedIn, removeSectionQuestion, wholeWordsLine } from "./EditWords";
import { Field, fieldEdit, isFieldKind } from "./FieldScreen";
import { backPageInMemory } from "../back-page/BackPageFixture";
import { PaperEditor } from "./PaperEditorScreen";
import { SectionEditor } from "./SectionEditorScreen";

jest.mock("../own/OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));
jest.mock("../back-page/BackPageFile", () => ({
  backPageFile: { readSync: () => null, write: async () => undefined },
}));
jest.mock("../shelf/ChosenPaperFile", () => ({
  chosenPaperFile: { readSync: () => null, write: async () => undefined },
}));
jest.mock("../app-shell/Router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));

const morningBrief = findStarterPaper("morning-brief") as StarterPaper;
const names: Record<string, string> = {
  futurity: "Futurity",
  noirlab: "NSF NOIRLab",
  "govuk-news": "HM Government (GOV.UK)",
};
const paper = editPaper(
  editPaper(editPaper(ownPaperFrom(morningBrief), { kind: "addSectionWord", sectionId: "technology", word: "solar" }), {
    kind: "leaveOutWord",
    word: "transfer rumours",
  }),
  { kind: "leaveOutSource", sourceId: "futurity" },
);
const technology = paper.sections.find((section) => section.id === "technology");
const technologySources = paper.sources.filter((source) => source.sectionId === "technology");

const phone = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 0, left: 0, right: 0, bottom: 34 } };

async function show(element: React.JSX.Element): Promise<void> {
  await render(<SafeAreaProvider initialMetrics={phone}>{element}</SafeAreaProvider>);
}

beforeEach(() => {
  jest.mocked(router.push).mockClear();
  jest.mocked(router.back).mockClear();
});

describe("the Paper page", () => {
  it("shows the name, each Section with its budget and sources, and what is left out", async () => {
    await show(<PaperEditor paper={paper} names={names} edit={jest.fn()} />);
    expect(screen.getByRole("header", { name: "The Morning Brief, yours" })).toBeOnTheScreen();
    expect(screen.getByText("Changes print in your next paper.")).toBeOnTheScreen();
    const sectionRow = screen.getByRole("button", { name: /^Science and technology\. Up to 6 stories\. / });
    expect(sectionRow.props.accessibilityLabel).toContain("Futurity");
    expect(screen.getByText("Stories that mention “transfer rumours”")).toBeOnTheScreen();
    expect(
      screen.getByText("Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares."),
    ).toBeOnTheScreen();
  });

  it("opens a Section, and the sheets to rename, add a section and leave something out", async () => {
    await show(<PaperEditor paper={paper} names={names} edit={jest.fn()} />);
    await fireEvent.press(screen.getByRole("button", { name: /^Science and technology\./ }));
    await fireEvent.press(screen.getByRole("button", { name: "Rename The Morning Brief, yours" }));
    await fireEvent.press(screen.getByRole("button", { name: "Add a section" }));
    await fireEvent.press(screen.getByRole("button", { name: "Leave out a word or a source" }));
    expect(jest.mocked(router.push).mock.calls).toEqual([
      [{ pathname: "/edit/section/[id]", params: { id: "technology" } }],
      [{ pathname: "/edit/field", params: { kind: "renamePaper" } }],
      [{ pathname: "/edit/field", params: { kind: "addSection" } }],
      [{ pathname: "/edit/field", params: { kind: "leaveOut" } }],
    ]);
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("brings back what was left out", async () => {
    const edit = jest.fn<(change: PaperEdit) => void>();
    await show(<PaperEditor paper={paper} names={names} edit={edit} />);
    await fireEvent.press(screen.getByRole("button", { name: "Bring back Futurity" }));
    expect(edit).toHaveBeenCalledWith({ kind: "bringBack", rule: { kind: "mute_source", sourceId: "futurity" } });
  });

  it("leaves the crossword or the fact out of every paper, and not only of this one", async () => {
    const edit = jest.fn<(change: PaperEdit) => void>();
    const backPage = backPageInMemory();
    await show(<PaperEditor paper={paper} names={names} edit={edit} backPage={backPage} />);
    const control = screen.getByRole("switch", { name: "Print a crossword on Saturdays" });
    expect(control).toBeChecked();
    expect(screen.getByText(/The clues and the facts are written by Claude, an AI/)).toBeOnTheScreen();
    await fireEvent.press(control);
    expect(control).not.toBeChecked();
    expect(backPage.current().prints).toEqual({
      crossword: false,
      sudoku: true,
      codeword: false,
      wordSearch: false,
      didYouKnow: true,
    });
    const facts = screen.getByRole("switch", { name: "Print a “Did you know” every day" });
    await fireEvent.press(facts);
    expect(facts).not.toBeChecked();
    expect(backPage.current().prints.didYouKnow).toBe(false);
    expect(edit).not.toHaveBeenCalled();
  });

  it("says when the Paper has no Sections", async () => {
    await show(<PaperEditor paper={{ ...paper, sections: [] }} names={names} edit={jest.fn()} />);
    expect(screen.getByText("Add a section, then choose the sources it takes stories from.")).toBeOnTheScreen();
  });
});

describe("a Section's page", () => {
  it("steps the budget, sets a source's trust, and removes a source or a word", async () => {
    const edit = jest.fn<(change: PaperEdit) => void>();
    await show(<SectionEditor paper={paper} sectionId="technology" names={names} edit={edit} />);
    expect(screen.getByRole("header", { name: "Science and technology" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "More stories" }));
    const [trusted] = screen.getAllByRole("radio", { name: "Trusted" });
    if (trusted === undefined) {
      throw new Error("No source to trust");
    }
    await fireEvent.press(trusted);
    await fireEvent.press(screen.getByRole("button", { name: "Remove Futurity" }));
    await fireEvent.press(screen.getByRole("button", { name: "Remove “solar”" }));
    const first = technologySources[0]?.sourceId;
    expect(edit.mock.calls).toEqual([
      [{ kind: "setBudget", sectionId: "technology", budget: (technology?.budget ?? 0) + 1 }],
      [{ kind: "setTrust", sourceId: first, trust: "trusted" }],
      [{ kind: "removeSource", sourceId: "futurity" }],
      [{ kind: "removeSectionWord", sectionId: "technology", word: "solar" }],
    ]);
  });

  it("moves the Section, and goes to the sheets to add a source or a word and to rename", async () => {
    const edit = jest.fn<(change: PaperEdit) => void>();
    await show(<SectionEditor paper={paper} sectionId="technology" names={names} edit={edit} />);
    await fireEvent.press(screen.getByRole("button", { name: "Move Science and technology up" }));
    await fireEvent.press(screen.getByRole("button", { name: "Move Science and technology down" }));
    await fireEvent.press(screen.getByRole("button", { name: "Add a source" }));
    await fireEvent.press(screen.getByRole("button", { name: "Add a word" }));
    await fireEvent.press(screen.getByRole("button", { name: "Rename Science and technology" }));
    expect(edit.mock.calls).toEqual([
      [{ kind: "moveSection", sectionId: "technology", by: -1 }],
      [{ kind: "moveSection", sectionId: "technology", by: 1 }],
    ]);
    expect(jest.mocked(router.push).mock.calls).toEqual([
      [{ pathname: "/edit/add-source/[id]", params: { id: "technology" } }],
      [{ pathname: "/edit/field", params: { kind: "addWord", sectionId: "technology" } }],
      [{ pathname: "/edit/field", params: { kind: "renameSection", sectionId: "technology" } }],
    ]);
  });

  it("asks before removing a Section with sources, and removes an empty one at once", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const edit = jest.fn<(change: PaperEdit) => void>();
    await show(<SectionEditor paper={paper} sectionId="technology" names={names} edit={edit} />);
    await fireEvent.press(screen.getByRole("button", { name: "Remove Science and technology" }));
    expect(edit).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    expect(alert.mock.calls[0]?.[0]).toBe("Remove Science and technology?");
    buttons[1]?.onPress?.();
    expect(edit).toHaveBeenCalledWith({ kind: "removeSection", sectionId: "technology" });
    expect(router.back).toHaveBeenCalledTimes(1);

    const empty = editPaper(paper, { kind: "addSection", name: "Space" });
    await show(<SectionEditor paper={empty} sectionId="space" names={names} edit={edit} />);
    expect(screen.getByText("No sources yet. Add one, or a word to look for.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Move Space down" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Remove Space" }));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(edit).toHaveBeenLastCalledWith({ kind: "removeSection", sectionId: "space" });
    alert.mockRestore();
  });

  it("says the Section is gone when it was removed", async () => {
    await show(<SectionEditor paper={paper} sectionId="gone" names={names} edit={jest.fn()} />);
    expect(screen.getByText("This section is gone")).toBeOnTheScreen();
  });
});

describe("adding a source", () => {
  it("lists the catalogue by name, says where a source already is, and adds another to the Section", async () => {
    const edit = jest.fn<(change: PaperEdit) => void>();
    await show(
      <AddSource
        paper={paper}
        sectionId="technology"
        catalogue={{ kind: "ready", names: { ...names, unprinted: "A Lone Source" } }}
        retry={jest.fn()}
        edit={edit}
      />,
    );
    expect(screen.getByRole("header", { name: "Add a source to Science and technology" })).toBeOnTheScreen();
    expect(screen.getByText("In your Science and technology section")).toBeOnTheScreen();
    expect(screen.getByText("In your News section")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add Futurity" })).toBeNull();
    expect(screen.getByText("Printed in The Technology Ledger")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Add NSF NOIRLab" }));
    expect(edit).toHaveBeenCalledWith({ kind: "addSource", sectionId: "technology", sourceId: "noirlab" });
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("says when it is offline or the list did not arrive, and tries again", async () => {
    const retry = jest.fn();
    await show(<AddSource paper={paper} sectionId="technology" catalogue={{ kind: "offline" }} retry={retry} />);
    expect(screen.getByText("You’re offline")).toBeOnTheScreen();
    await show(<AddSource paper={paper} sectionId="technology" catalogue={{ kind: "failed" }} retry={retry} />);
    await fireEvent.press(screen.getByText("Try again"));
    expect(retry).toHaveBeenCalledTimes(1);
    await show(<AddSource paper={paper} sectionId="technology" catalogue={{ kind: "loading" }} retry={retry} />);
    expect(screen.queryByText("Try again")).toBeNull();
  });
});

describe("the one-field sheet", () => {
  it("starts from the current name, saves the edit and closes", async () => {
    const edit = jest.fn<(change: PaperEdit) => Promise<void>>(async () => undefined);
    await show(<Field kind="renameSection" paper={paper} sectionId="technology" names={names} edit={edit} />);
    const field = screen.getByLabelText("Name");
    expect(field.props.value).toBe("Science and technology");
    await fireEvent.changeText(field, "Gadgets");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(edit).toHaveBeenCalledWith({ kind: "renameSection", sectionId: "technology", name: "Gadgets" });
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("saves nothing blank, and says so when the edit is already there", async () => {
    const edit = jest.fn<(change: PaperEdit) => Promise<void>>(async () => {
      throw new Error("That rule is already there.");
    });
    await show(<Field kind="addWord" paper={paper} sectionId="technology" names={names} edit={edit} />);
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(edit).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Word"), "solar");
    await fireEvent(screen.getByLabelText("Word"), "submitEditing");
    expect(await screen.findByText("That’s already in your paper.")).toBeOnTheScreen();
    expect(router.back).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Word"), "solar power");
    expect(screen.queryByText("That’s already in your paper.")).toBeNull();
  });

  it("says when the phone could not save the change", async () => {
    const edit = jest.fn<(change: PaperEdit) => Promise<void>>(async () => {
      throw new PaperNotSaved(new Error("Disk full"));
    });
    await show(<Field kind="addSection" paper={paper} sectionId="" names={names} edit={edit} />);
    await fireEvent.changeText(screen.getByLabelText("Name"), "Space");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("That change couldn’t be saved on this device, so it was undone. Try again."),
    ).toBeOnTheScreen();
    expect(router.back).not.toHaveBeenCalled();
  });

  it("leaves out a source from the Paper's sources, except one already left out", async () => {
    const edit = jest.fn<(change: PaperEdit) => Promise<void>>(async () => undefined);
    await show(<Field kind="leaveOut" paper={paper} sectionId="" names={names} edit={edit} />);
    expect(screen.queryByRole("button", { name: "Leave out Futurity" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Leave out HM Government (GOV.UK)" }));
    expect(edit).toHaveBeenCalledWith({ kind: "leaveOutSource", sourceId: "govuk-news" });
  });

  it("makes the edit for each kind of field", () => {
    expect(isFieldKind("addSection")).toBe(true);
    expect(isFieldKind("rename")).toBe(false);
    expect(isFieldKind(undefined)).toBe(false);
    expect(fieldEdit("renamePaper", "Mine", "")).toEqual({ kind: "renamePaper", name: "Mine" });
    expect(fieldEdit("addSection", "Space", "")).toEqual({ kind: "addSection", name: "Space" });
    expect(fieldEdit("addWord", "solar", "tech")).toEqual({ kind: "addSectionWord", sectionId: "tech", word: "solar" });
    expect(fieldEdit("leaveOut", "rumours", "")).toEqual({ kind: "leaveOutWord", word: "rumours" });
  });
});

describe("making your own Paper", () => {
  const stores = () => {
    const own = ownPaperStoreFrom(
      { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
      jest.fn(),
    );
    const chosen = chosenPaperFrom(
      { readSync: () => JSON.stringify({ paperId: "morning-brief" }), write: async () => undefined },
      jest.fn(),
      own,
    );
    return { own, chosen };
  };

  it("copies the Starter Paper on the first edit, and turns to the copy only when the editor closes", async () => {
    const { own, chosen } = stores();
    beginEditing("morning-brief");
    await act(() => applyEdit({ kind: "setTrust", sourceId: "futurity", trust: "trusted" }, own));
    await act(() => applyEdit({ kind: "renamePaper", name: "Mine" }, own));
    expect(chosen.current()?.id).toBe("morning-brief");
    await act(() => finishEditing({ own, chosen }));
    expect(chosen.current()).toEqual({ id: "yours", name: "Mine" });
    expect(editingFrom()).toBeUndefined();
  });

  it("stays on the Starter Paper when the editor closes with nothing changed", async () => {
    const { own, chosen } = stores();
    beginEditing("morning-brief");
    await act(() => finishEditing({ own, chosen }));
    expect(chosen.current()?.id).toBe("morning-brief");
  });

  it("says on the page when a change could not be saved, and clears it with the next that works", async () => {
    let failing = true;
    const own = ownPaperStoreFrom(
      {
        readSync: () => null,
        write: async () => {
          if (failing) {
            throw new Error("Disk full");
          }
        },
        keepAside: () => undefined,
      },
      jest.fn(),
    );
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    beginEditing("morning-brief");
    await show(<PaperEditor paper={paper} names={names} edit={jest.fn()} />);
    await act(async () => makeEdit({ kind: "renamePaper", name: "Mine" }, own));
    expect(
      await screen.findByText("That change couldn’t be saved on this device, so it was undone. Try again."),
    ).toBeOnTheScreen();
    expect(own.current()).toBeNull();
    failing = false;
    await act(async () => makeEdit({ kind: "renamePaper", name: "Mine" }, own));
    await waitFor(() => expect(screen.queryByText(/couldn’t be saved/)).toBeNull());
    await act(async () => makeEdit({ kind: "setBudget", sectionId: "news", budget: 11 }, own));
    expect(await screen.findByText("That change doesn’t fit your paper, so nothing changed.")).toBeOnTheScreen();
    error.mockRestore();
    beginEditing(undefined);
  });

  it("says when the copy prints", async () => {
    await show(<PaperEditor paper={paper} names={names} isCopy edit={jest.fn()} />);
    expect(screen.getByText("Your paper prints when you’re done.")).toBeOnTheScreen();
  });
});

describe("the catalogue", () => {
  it("is the pool's sources, fetched once a run, or offline, or failed and logged", async () => {
    forgetCatalogue();
    const log = jest.fn();
    expect(await loadCatalogue(async () => ({ kind: "offline", cause: "x" }), log)).toEqual({ kind: "offline" });
    expect(await loadCatalogue(async () => ({ kind: "failed", reason: "500" }), log)).toEqual({ kind: "failed" });
    expect(await loadCatalogue(async () => ({ kind: "fetched", json: {} }), log)).toEqual({ kind: "failed" });
    expect(log).toHaveBeenCalledTimes(2);
    const pool = { version: 1, date: "2026-12-20", cutoff: 1, sources: names, stories: [] };
    expect(await loadCatalogue(async () => ({ kind: "fetched", json: pool }), log)).toEqual({ kind: "ready", names });
    expect(await loadCatalogue(async () => ({ kind: "offline", cause: "x" }), log)).toEqual({ kind: "ready", names });
    forgetCatalogue();
  });

  it("brings the sites that asked us to stop, before a site is looked at", async () => {
    forgetCatalogue();
    expect(await sitesThatDeclined()).toEqual([]);
    const declinedSites = ["nos.example"];
    const pool = { version: 1, date: "2026-12-20", cutoff: 1, sources: names, stories: [], declinedSites };
    await loadCatalogue(async () => ({ kind: "fetched", json: pool }), jest.fn());
    expect(await sitesThatDeclined()).toEqual(declinedSites);
    forgetCatalogue();
  });
});

describe("the names the editor knows", () => {
  it("come from the last Edition printed, whichever Paper it was, until the catalogue arrives", () => {
    forgetCatalogue();
    const parsed = parseEditionBundle({ ...fixture, sources: { ...fixture.sources, nasa: "NASA, renamed" } });
    if (!parsed.ok) {
      throw new Error(parsed.reason);
    }
    rememberEdition(parsed.bundle);
    expect(knownNames().nasa).toBe("NASA, renamed");
    expect(knownNames().eff).toBe("Electronic Frontier Foundation");
    expect(knownNames()["meridian-weekly"]).toBe("Meridian Weekly");
  });

  it("hold the reader's own name for a site they added, also when the paper or our list has another", () => {
    forgetCatalogue();
    const url = "https://nos.nl/feed";
    const withSite = editPaper(paper, {
      kind: "addFeed",
      sectionId: "technology",
      feed: { url, name: "Het nieuws", language: "nl" },
    });
    const sourceId = feedSourceId(url);
    const parsed = parseEditionBundle({ ...fixture, sources: { ...fixture.sources, [sourceId]: "NOS" } });
    if (!parsed.ok) {
      throw new Error(parsed.reason);
    }
    rememberEdition(parsed.bundle);
    expect(knownNames(withSite)[sourceId]).toBe("Het nieuws");
  });

  it("cover every source of every Starter Paper, before any paper or pool brought them", () => {
    forgetCatalogue();
    const names = knownNames();
    const sources = starterPapers.flatMap(({ sections }) => sections.flatMap(({ sourceIds }) => sourceIds));
    expect(sources.filter((sourceId) => !(sourceId in names))).toEqual([]);
  });

  it("never let a source's id through", async () => {
    const gone = { ...paper, sources: [{ sourceId: "post-parliament", trust: "normal" as const, sectionId: "news" }] };
    await show(<PaperEditor paper={gone} names={{}} edit={jest.fn()} />);
    expect(screen.getAllByText("A source without a name")).not.toHaveLength(0);
    expect(screen.queryByText(/post-parliament/)).toBeNull();
  });
});

describe("the editor's words", () => {
  it("say truly which endings a word finds", () => {
    expect(wholeWordsLine).toContain("“study” doesn’t find “studies”");
    expect(containsPhrase("New studies of the coast", "study")).toBe(false);
  });

  it("count stories and sources, and list the papers that print a source", () => {
    expect(budgetLabel(1)).toBe("Up to 1 story");
    expect(budgetLabel(6)).toBe("Up to 6 stories");
    expect(removeSectionQuestion("Sport", 1).body).toBe("Sport and its source leave your paper.");
    expect(removeSectionQuestion("Sport", 2).body).toBe("Sport and its 2 sources leave your paper.");
    expect(printedIn([])).toBeUndefined();
    expect(printedIn(["A", "B", "C"])).toBe("Printed in A, B and C");
  });
});
