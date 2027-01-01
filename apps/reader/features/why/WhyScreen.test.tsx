import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { type EditionBundle, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { editingFrom } from "../edit/EditSession";
import { RulesScreen } from "./RulesScreen";
import { WhyScreen } from "./WhyScreen";

jest.mock("../app-shell/Router", () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock("../own/OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

const phone = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

function fixtureBundle(): EditionBundle {
  const parsed = parseEditionBundle(JSON.parse(JSON.stringify(fixture)));
  if (!parsed.ok) {
    throw new Error("The fixture Edition does not parse");
  }
  return parsed.bundle;
}

async function openWhy(storyKey: string, bundle: EditionBundle | null = fixtureBundle()): Promise<void> {
  await render(
    <SafeAreaProvider initialMetrics={phone}>
      <WhyScreen storyKey={storyKey} shown={() => bundle} />
    </SafeAreaProvider>,
  );
}

async function openRules(bundle: EditionBundle | null = fixtureBundle()): Promise<void> {
  await render(
    <SafeAreaProvider initialMetrics={phone}>
      <RulesScreen shown={() => bundle} />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("WhyScreen", () => {
  it("explains the story from the Edition in memory, without fetching anything", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch");
    await openWhy("lead");

    expect(screen.getByRole("header", { name: "Why is this here?" })).toBeOnTheScreen();
    expect(screen.getByText("Coastal towns agree a shared plan to hold back winter storms")).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        "Section. In News, because The Morning Brief’s News section takes stories from The Harbour Courier.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares."),
    ).toBeOnTheScreen();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("opens the Paper's rules from its link", async () => {
    await openWhy("news-3");
    await fireEvent.press(screen.getByRole("link", { name: "See The Morning Brief’s rules" }));
    expect(router.push).toHaveBeenCalledWith("/rules");
  });

  it("in the reader's own Paper, leads each line from a rule, and the rules link, to the editor", async () => {
    const bundle = fixtureBundle();
    await openWhy("lead", { ...bundle, paper: { ...bundle.paper, id: "yours" } });
    await fireEvent.press(screen.getByRole("button", { name: /^Section\. In News/ }));
    expect(router.push).toHaveBeenLastCalledWith(
      { pathname: "/edit/section/[id]", params: { id: "news" } },
      { withAnchor: true },
    );
    await fireEvent.press(screen.getByRole("link", { name: "Edit this paper" }));
    expect(router.push).toHaveBeenLastCalledWith("/edit");
    expect(editingFrom()).toBeUndefined();
  });

  it("has no link to the rules when the Edition does not carry them", async () => {
    const bundle = fixtureBundle();
    await openWhy("news-3", { ...bundle, paper: { ...bundle.paper, rules: null } });
    expect(screen.getByRole("header", { name: "Why is this here?" })).toBeOnTheScreen();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says a story the Edition does not hold is not in today's paper, and closes", async () => {
    await openWhy("not-a-story");
    expect(screen.getByRole("header", { name: "Not in your latest paper" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("says the same when there is no Edition in memory", async () => {
    await openWhy("lead", null);
    expect(screen.getByRole("header", { name: "Not in your latest paper" })).toBeOnTheScreen();
  });

  it("closes on the escape gesture", async () => {
    await openWhy("lead");
    await fireEvent(screen.getByTestId("why"), "accessibilityEscape");
    expect(router.back).toHaveBeenCalled();
  });
});

describe("RulesScreen", () => {
  it("lists the Paper's rules as the Edition was printed with them, under Close", async () => {
    await openRules();
    expect(screen.getByRole("header", { name: "The Morning Brief’s rules" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Sport. Up to 5 stories")).toBeOnTheScreen();
    expect(screen.getByText("Field and Stand, Touchline Weekly")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Close" }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("says there are no rules to show without an Edition that carries them", async () => {
    await openRules(null);
    expect(screen.getByRole("header", { name: "No rules to show" })).toBeOnTheScreen();
    const bundle = fixtureBundle();
    await openRules({ ...bundle, paper: { ...bundle.paper, rules: null } });
    expect(screen.getByRole("header", { name: "No rules to show" })).toBeOnTheScreen();
  });
});
