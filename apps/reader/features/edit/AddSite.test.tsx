import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  editPaper,
  feedSourceId,
  type FeedStory,
  findStarterPaper,
  mostReaderFeeds,
  ownPaperFrom,
  type Paper,
  type PaperEdit,
  type StarterPaper,
} from "@slowpaper/core";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import type { LookedFor } from "../feeds/LookForFeed";
import { AddSource, type Look } from "./AddSourceScreen";
import { SourceLanguage } from "./LanguageScreen";
import { SectionEditor } from "./SectionEditorScreen";

jest.mock("../own/OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));
jest.mock("../shelf/ChosenPaperFile", () => ({
  chosenPaperFile: { readSync: () => null, write: async () => undefined },
}));
jest.mock("../app-shell/Router", () => ({ router: { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() } }));

const phone = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 0, left: 0, right: 0, bottom: 34 } };
const url = "https://liman.example/rss";
const paper = editPaper(ownPaperFrom(findStarterPaper("morning-brief") as StarterPaper), {
  kind: "addSection",
  name: "Harbours",
});

function story(title: string, publishedAt: number | null = Date.now()): FeedStory {
  return {
    canonicalUrl: `https://liman.example/${encodeURIComponent(title)}`,
    title,
    standfirst: null,
    excerptTruncated: false,
    imageUrl: null,
    imageWidth: null,
    byline: null,
    publishedAt,
  };
}

function found(stories: FeedStory[], title: string | null = "Liman Haber"): LookedFor {
  return { kind: "feed", feed: { url, readFrom: url, title, language: "tr", stories } };
}

const four = found([story("Liman açıldı"), story("Vapurlar döndü"), story("الميناء يفتح"), story("Dördüncü haber")]);

let edit: jest.Mock<(change: PaperEdit) => void>;
let look: jest.Mock<Look>;

async function show(element: React.JSX.Element): Promise<void> {
  await render(<SafeAreaProvider initialMetrics={phone}>{element}</SafeAreaProvider>);
}

async function lookAt(address: string, answer: LookedFor, into: Paper = paper): Promise<void> {
  look.mockResolvedValue(answer);
  await show(
    <AddSource
      paper={into}
      sectionId="harbours"
      catalogue={{ kind: "loading" }}
      retry={jest.fn()}
      edit={edit}
      look={look}
    />,
  );
  await fireEvent.changeText(screen.getByLabelText("Web address"), address);
  await press("Look for its stories");
}

async function press(name: string): Promise<void> {
  await fireEvent.press(screen.getByRole("button", { name }));
}

beforeEach(() => {
  jest.mocked(router.push).mockClear();
  jest.mocked(router.back).mockClear();
  jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
  edit = jest.fn<(change: PaperEdit) => void>();
  look = jest.fn<Look>();
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe("adding a site", () => {
  it("shows its name, language and three newest stories first, and adds it to the Section", async () => {
    await lookAt("www.liman.example", four);
    expect(look).toHaveBeenCalledWith("www.liman.example", expect.anything());
    expect(screen.getByRole("header", { name: "Liman Haber" })).toBeOnTheScreen();
    expect(screen.getByText("Found at liman.example. In Turkish.")).toBeOnTheScreen();
    expect(screen.getByText("Liman açıldı").props.accessibilityLanguage).toBe("tr");
    expect(screen.getByText("الميناء يفتح")).toHaveStyle({ writingDirection: "rtl", textAlign: "right" });
    expect(screen.queryByText("Dördüncü haber")).toBeNull();
    expect(screen.getByText(/straight from liman.example. That site sees your IP address/)).toBeOnTheScreen();
    expect(edit).not.toHaveBeenCalled();
    await press("Add to Harbours");
    expect(edit).toHaveBeenCalledWith({
      kind: "addFeed",
      sectionId: "harbours",
      feed: { url, name: "Liman Haber", language: "tr" },
    });
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("adds it to a country's Section, which the reader may not have yet (spec 022, item 10)", async () => {
    look.mockResolvedValue(four);
    await show(
      <AddSource
        paper={paper}
        sectionId="TR"
        country="Turkey"
        catalogue={{ kind: "ready", names: { liman: "Checked" } }}
        retry={jest.fn()}
        edit={edit}
        look={look}
      />,
    );
    expect(screen.getByRole("header", { name: "Add a source to Turkey" })).toBeOnTheScreen();
    expect(screen.queryByText("Or one we have checked")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Web address"), "liman.example");
    await press("Look for its stories");
    await press("Add to Turkey");
    expect(edit).toHaveBeenCalledWith({
      kind: "addSites",
      section: "Turkey",
      feeds: [{ url, name: "Liman Haber", language: "tr" }],
    });
    expect(router.dismissTo).toHaveBeenCalledWith("/edit");
  });

  it("adds it under the name and language the reader corrects", async () => {
    await lookAt("liman.example", four);
    await press("Change the name or language");
    expect(screen.getAllByRole("button")[1]).toHaveProp("accessibilityLabel", "Turkish. Chosen. Türkçe");
    await fireEvent.changeText(screen.getByLabelText("Name"), "Liman");
    await fireEvent.changeText(screen.getByLabelText("Find a language"), "arab");
    await fireEvent(screen.getByLabelText("Find a language"), "submitEditing");
    await press("Done");
    expect(screen.getByRole("header", { name: "Liman" })).toBeOnTheScreen();
    await press("Add to Harbours");
    expect(edit).toHaveBeenCalledWith(expect.objectContaining({ feed: { url, name: "Liman", language: "ar" } }));
  });

  it("keeps a language the reader picks in its place, under their finger", async () => {
    await lookAt("liman.example", four);
    await press("Change the name or language");
    const rows = () => screen.getAllByRole("button").map((row) => String(row.props.accessibilityLabel));
    const before = rows();
    const dutch = before.findIndex((row) => row.startsWith("Dutch"));
    await press(before[dutch] as string);
    expect(rows()[dutch]).toBe("Dutch. Chosen. Nederlands");
    expect(rows()[1]).toBe("Turkish. Türkçe");
  });

  it("goes by the site's name when the feed has none, or the reader leaves it blank", async () => {
    await lookAt("liman.example", found([story("Liman açıldı")], null));
    await press("Change the name or language");
    await fireEvent.changeText(screen.getByLabelText("Name"), " ");
    await press("Done");
    expect(screen.getByRole("header", { name: "liman.example" })).toBeOnTheScreen();
  });

  it("goes back to the field, with what was typed, and closes from there", async () => {
    await lookAt("liman.example", four);
    await press("Back");
    expect(screen.getByLabelText("Web address")).toHaveProp("value", "liman.example");
    await press("Cancel");
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("lets the reader pick when a site has several lists, each with its address", async () => {
    const choices = [
      { url: "https://liman.example/rss/sport", title: "Liman" },
      { url: "https://liman.example/rss/news", title: null },
    ];
    await lookAt("liman.example", { kind: "several", choices });
    look.mockResolvedValue(four);
    await press("Liman. liman.example/rss/sport");
    expect(look).toHaveBeenLastCalledWith("https://liman.example/rss/sport", expect.anything());
    expect(screen.getByRole("header", { name: "Liman Haber" })).toBeOnTheScreen();
  });

  it("says where the site already is, or that the paper is full, and adds nothing", async () => {
    const added = editPaper(paper, {
      kind: "addFeed",
      sectionId: "news",
      feed: { url, name: "Liman", language: null },
    });
    await lookAt("liman.example", four, added);
    expect(screen.getByText("It’s already in News.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add to Harbours" })).toBeNull();

    let full = paper;
    for (let count = 0; count < mostReaderFeeds; count += 1) {
      const feed = { url: `https://${count}.example/rss`, name: `${count}`, language: null };
      full = editPaper(full, { kind: "addFeed", sectionId: "harbours", feed });
    }
    await lookAt("liman.example", four, full);
    expect(screen.getByText(/^Your paper has 20 sites of your own/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add to Harbours" })).toBeNull();
  });
});

describe("looking for a site", () => {
  it("says that it looks, stops when asked, and ignores an answer that comes after that", async () => {
    let answer: (found: LookedFor) => void = () => undefined;
    look.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await show(
      <AddSource paper={paper} sectionId="harbours" catalogue={{ kind: "loading" }} retry={jest.fn()} look={look} />,
    );
    await press("Look for its stories");
    expect(look).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Web address"), "liman.example");
    await fireEvent(screen.getByLabelText("Web address"), "submitEditing");
    expect(screen.getByText("Looking at liman.example…")).toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith("Looking at liman.example…");
    await press("Stop looking");
    expect(look.mock.calls[0]?.[1].aborted).toBe(true);
    await act(async () => answer(four));
    expect(screen.getByRole("button", { name: "Look for its stories" })).toBeOnTheScreen();
  });

  it("stops when the sheet closes", async () => {
    look.mockImplementation(() => new Promise(() => undefined));
    await show(
      <AddSource paper={paper} sectionId="harbours" catalogue={{ kind: "loading" }} retry={jest.fn()} look={look} />,
    );
    await fireEvent.changeText(screen.getByLabelText("Web address"), "liman.example");
    await press("Look for its stories");
    await screen.unmount();
    expect(look.mock.calls[0]?.[1].aborted).toBe(true);
  });

  it("says what went wrong, and looks again", async () => {
    await lookAt("liman.example", { kind: "none" });
    expect(screen.getByText("No stories found at liman.example")).toBeOnTheScreen();
    look.mockResolvedValue(four);
    await press("Look again");
    expect(screen.getByRole("header", { name: "Liman Haber" })).toBeOnTheScreen();
  });

  it("adds no list that is empty or has stopped", async () => {
    await lookAt("liman.example", found([]));
    expect(screen.getByText("No stories at liman.example now")).toBeOnTheScreen();
    await lookAt("liman.example", found([story("Eski haber", Date.UTC(2023, 4, 17))]));
    expect(screen.getByText("These stories have stopped")).toBeOnTheScreen();
  });

  it("says so when looking fails in a way nobody foresaw", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    look.mockRejectedValue(new Error("Unforeseen"));
    await show(
      <AddSource paper={paper} sectionId="harbours" catalogue={{ kind: "loading" }} retry={jest.fn()} look={look} />,
    );
    await fireEvent.changeText(screen.getByLabelText("Web address"), "liman.example");
    await press("Look for its stories");
    expect(await screen.findByText("Slowpaper can’t read liman.example")).toBeOnTheScreen();
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe("a site in its Section", () => {
  const sourceId = feedSourceId(url);
  const added = editPaper(paper, {
    kind: "addFeed",
    sectionId: "harbours",
    feed: { url, name: "Liman", language: "en" },
  });

  it("says where it comes from, what kept it out of the last paper, and leads to its language", async () => {
    await show(
      <SectionEditor
        paper={added}
        sectionId="harbours"
        names={{ [sourceId]: "Liman" }}
        missing={() => "noAnswer"}
        edit={edit}
      />,
    );
    expect(
      screen.getByText(
        "From liman.example, in English. The last paper went without it: it gave no stories we could read in time.",
      ),
    ).toBeOnTheScreen();
    await press("Change the language of Liman");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/edit/language", params: { sourceId } });
  });

  it("corrects the language, and closes", async () => {
    await show(<SourceLanguage paper={added} sourceId={sourceId} edit={edit} />);
    expect(screen.getByRole("header", { name: "The language of Liman" })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Find a language"), "klingon");
    expect(screen.getByText("No language by that name. Try its name in English.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Find a language"), "turk");
    await press("Turkish. Türkçe");
    expect(edit).toHaveBeenCalledWith({ kind: "setLanguage", sourceId, language: "tr" });
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("says when the source is gone", async () => {
    await show(<SourceLanguage paper={paper} sourceId={sourceId} edit={edit} />);
    expect(screen.getByRole("header", { name: "This source is gone" })).toBeOnTheScreen();
  });
});
