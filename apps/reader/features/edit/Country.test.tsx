import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  editPaper,
  feedSourceId,
  findStarterPaper,
  mostReaderFeeds,
  ownPaperFrom,
  type Paper,
  type PaperEdit,
  type StarterPaper,
  type SuggestedSite,
} from "@slowpaper/core";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { Countries } from "./CountriesScreen";
import { CountryPage } from "./CountryScreen";
import { countryOf } from "./Countries";
import type { SiteListsState } from "./SiteLists";

jest.mock("../own/OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));
jest.mock("../shelf/ChosenPaperFile", () => ({
  chosenPaperFile: { readSync: () => null, write: async () => undefined },
}));
jest.mock("../app-shell/Router", () => ({ router: { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() } }));

const phone = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 0, left: 0, right: 0, bottom: 34 } };
const paper = ownPaperFrom(findStarterPaper("morning-brief") as StarterPaper);

const site = (name: string, rest: Partial<SuggestedSite> = {}): SuggestedSite => ({
  url: `https://${name.toLowerCase()}.example/rss`,
  name,
  publisher: name,
  language: "tr",
  about: "National",
  small: false,
  ticked: false,
  termsRead: "2027-01-01",
  ...rest,
});
const turkish = [site("Vapur", { ticked: true }), site("Liman", { ticked: true }), site("Martı")];
const ready = (TR: SuggestedSite[], rest: Record<string, SuggestedSite[]> = {}): SiteListsState => ({
  kind: "ready",
  countries: { TR, ...rest },
});
const feedOf = (number: number) => ({
  url: `https://own-${number}.example/rss`,
  name: `Own ${number}`,
  language: null,
});
const withFeeds = (count: number): Paper =>
  editPaper(paper, {
    kind: "addSites",
    section: "Mine",
    feeds: Array.from({ length: count }, (_, number) => feedOf(number)),
  });

let edit: jest.Mock<(change: PaperEdit) => void>;
const retry = jest.fn();

async function show(element: React.JSX.Element): Promise<void> {
  await render(<SafeAreaProvider initialMetrics={phone}>{element}</SafeAreaProvider>);
}
const showCountry = (state: SiteListsState, into: Paper = paper, code = "TR"): Promise<void> =>
  show(<CountryPage country={countryOf(code)!} state={state} retry={retry} paper={into} edit={edit} />);
const press = (name: string): Promise<void> => fireEvent.press(screen.getByRole("button", { name }));
const tick = (name: string): Promise<void> => fireEvent.press(screen.getByRole("checkbox", { name }));
const headings = (): string[] => screen.getAllByRole("header").map((header) => String(header.props.children));

beforeEach(() => {
  jest.clearAllMocks();
  edit = jest.fn<(change: PaperEdit) => void>();
});

describe("a country's page", () => {
  it("adds only the sites that are ticked, as one Section, and goes back to the editor (Added criterion)", async () => {
    await showCountry(ready(turkish));
    expect(
      screen.getByText(
        "We found three sites for Turkey, all in Turkish. We ticked two for the day’s main news. Change it as you like.",
      ),
    ).toBeOnTheScreen();
    await tick("Liman. National");
    await tick("Martı. National");
    expect(edit).not.toHaveBeenCalled();
    await press("Add Turkey, 2 sites");
    const added = edit.mock.calls[0]?.[0] as PaperEdit;
    expect(added).toMatchObject({
      kind: "addSites",
      section: "Turkey",
      feeds: [
        { url: "https://vapur.example/rss", name: "Vapur", language: "tr", suggested: true, publisher: "Vapur" },
        { name: "Martı" },
      ],
    });
    expect(editPaper(paper, added).sections.at(-1)?.name).toBe("Turkey");
    expect(router.dismissTo).toHaveBeenCalledWith("/edit");
  });

  it("waits for a tick before it adds anything", async () => {
    await showCountry(ready([site("Vapur")]));
    expect(screen.getByText("We found one site for Turkey, in Turkish. Tick the ones you want.")).toBeOnTheScreen();
    await press("Tick a site to add");
    expect(edit).not.toHaveBeenCalled();
  });

  it("names each site's language when they differ, and sets small sites apart, unticked", async () => {
    await showCountry(ready([...turkish, site("Ferry", { small: true, language: "en", about: "Izmir" })]));
    expect(screen.getByRole("header", { name: "Small and independent" })).toBeOnTheScreen();
    expect(screen.getByText(/^We found four sites for Turkey\. We ticked two/)).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Ferry. English. Izmir", checked: false })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Vapur. Turkish. National", checked: true })).toBeOnTheScreen();
  });

  it("doesn't count what it found when there are enough sites", async () => {
    await showCountry(ready([...turkish, site("Dalga"), site("Kıyı")]));
    expect(screen.getByText(/^All in Turkish\. We ticked two/)).toBeOnTheScreen();
  });

  it("says where a site is already, and leaves it there (Already there criterion)", async () => {
    const own = editPaper(paper, {
      kind: "addSites",
      section: "Mornings",
      feeds: [{ url: turkish[0]!.url, name: "Vapur", language: "tr" }],
    });
    await showCountry(ready(turkish), own);
    expect(screen.getByText("Already in your Mornings section")).toBeOnTheScreen();
    expect(screen.getByText(/You have some of them\. We ticked one for the day’s main news/)).toBeOnTheScreen();
    await press("Add Turkey, 1 site");
    const after = editPaper(own, edit.mock.calls[0]?.[0] as PaperEdit);
    expect(after.sources.find(({ sourceId }) => sourceId === feedSourceId(turkish[0]!.url))).toEqual(
      own.sources.at(-1),
    );
  });

  it("doesn't claim a tick or a new Section when the reader has both", async () => {
    const own = editPaper(paper, {
      kind: "addSites",
      section: "Turkey",
      feeds: turkish.slice(0, 2).map(({ url, name, language }) => ({ url, name, language })),
    });
    await showCountry(ready(turkish), own);
    expect(screen.getByText(/You have the ones we’d tick\. Add more if you like\.$/)).toBeOnTheScreen();
    expect(screen.getByText(/^They join your Turkey section\. Your phone fetches/)).toBeOnTheScreen();
  });

  it("has nothing to tick or add when the reader has every site on the list", async () => {
    const own = editPaper(paper, {
      kind: "addSites",
      section: "Turkey",
      feeds: turkish.map(({ url, name, language }) => ({ url, name, language })),
    });
    await showCountry(ready(turkish), own);
    expect(
      screen.getByText("We found three sites for Turkey, all in Turkish. All of them are in your paper."),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Tick a site to add" })).toBeNull();
    expect(screen.queryByText(/join your Turkey section/)).toBeNull();
    expect(screen.getByRole("button", { name: "Add another site you know" })).toBeOnTheScreen();
  });

  it("says when the paper is full, or hasn't room for every tick", async () => {
    await showCountry(ready(turkish), withFeeds(mostReaderFeeds));
    expect(screen.getByText("Your paper has 20 sites, as many as it can hold. Remove one first.")).toBeOnTheScreen();
    await showCountry(ready(turkish), withFeeds(mostReaderFeeds - 1));
    expect(screen.getByText("Your paper has room for 1 site more: it holds 20. Take a tick away.")).toBeOnTheScreen();
    await tick("Liman. National");
    expect(screen.getByRole("button", { name: "Add Turkey, 1 site" })).toBeOnTheScreen();
  });

  it("is never a dead end: a country without a list, and lists that didn't come, offer a site the reader knows", async () => {
    await showCountry(ready(turkish), paper, "NL");
    expect(
      screen.getByText("Our list for the Netherlands isn’t ready yet. You can add a site you know."),
    ).toBeOnTheScreen();
    await press("Add a site");
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/edit/add-source/[id]",
      params: { id: "NL", country: "Netherlands" },
    });
    await showCountry({ kind: "failed" });
    await press("Try again");
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Add a site" })).toBeOnTheScreen();
    await showCountry({ kind: "offline" });
    expect(screen.getByText("You’re offline")).toBeOnTheScreen();
    await press("Try again");
    expect(retry).toHaveBeenCalledTimes(2);
    await showCountry(ready([]));
    expect(screen.getByText("We have no site for Turkey. Do you know one?")).toBeOnTheScreen();
    await showCountry({ kind: "loading" });
    expect(screen.getByText("Fetching the list of sites…")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add a site" })).toBeOnTheScreen();
  });
});

describe("the list of countries", () => {
  it("starts with the phone's region, then the countries with a list, then every other one", async () => {
    await show(<Countries state={ready(turkish, { NL: [site("Dijk")] })} retry={retry} region="NL" />);
    expect(headings()).toEqual(["News from a country", "From your settings", "More with a list", "No list yet"]);
    const rows = screen.getAllByRole("button").map((row) => String(row.props.accessibilityLabel));
    expect(rows.slice(1, 4)).toEqual(["Netherlands. 1 site", "Turkey. 3 sites", "Afghanistan"]);
    expect(rows).toHaveLength(198);
    await press("Turkey. 3 sites");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/edit/country/[code]", params: { code: "TR" } });
  });

  it("leaves out the region when the phone doesn't say it", async () => {
    await show(<Countries state={ready(turkish)} retry={retry} region={null} />);
    expect(headings()).toEqual(["News from a country", "With a list", "No list yet"]);
  });

  it("finds a country by typing, and opens the only one left", async () => {
    await show(<Countries state={ready(turkish)} retry={retry} region="NL" />);
    const field = screen.getByLabelText("Find a country");
    await fireEvent.changeText(field, "new");
    await fireEvent(field, "submitEditing");
    expect(router.push).not.toHaveBeenCalled();
    await fireEvent.changeText(field, "turke");
    await fireEvent(field, "submitEditing");
    expect(router.push).toHaveBeenCalledTimes(1);
    await fireEvent.changeText(field, "atlantis");
    expect(screen.getByText("No country by that name. Try its name in English.")).toBeOnTheScreen();
  });

  it("says when the lists didn't come, and still leads to every country", async () => {
    await show(<Countries state={{ kind: "failed" }} retry={retry} region="NL" />);
    await press("Try again");
    expect(retry).toHaveBeenCalledTimes(1);
    expect(headings()).toEqual(expect.arrayContaining(["From your settings", "Every country"]));
    await press("France");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/edit/country/[code]", params: { code: "FR" } });
    await show(<Countries state={{ kind: "offline" }} retry={retry} region="NL" />);
    expect(screen.getByText("You’re offline")).toBeOnTheScreen();
  });
});
