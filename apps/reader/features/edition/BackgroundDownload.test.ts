import { describe, expect, it, jest } from "@jest/globals";
import type { EditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

import { editionDownloadTask, registerEditionDownload, runEditionDownload } from "./BackgroundDownload";
import type { FetchedJson } from "./EditionSource";
import { backgroundPatience } from "../feeds/AskFeeds";
import { morningNotification } from "../notification/MorningNotification";
import { liveDependencies } from "./LiveDependencies";
import type { EditionDependencies } from "./OpenEdition";
import { imageUrlsOf } from "./PrefetchImages";
import fixtureTexts from "./FullTextsFixture.json";

jest.mock("expo-background-task", () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: jest.fn(async () => undefined),
}));
let mockChosenPaperId: string | null = null;
jest.mock("../shelf/ChosenPaper", () => ({
  chosenPaper: { current: () => (mockChosenPaperId === null ? null : { id: mockChosenPaperId }) },
}));
jest.mock("../notification/MorningNotification", () => ({ morningNotification: { downloaded: jest.fn() } }));
jest.mock("./LiveDependencies", () => ({ liveDependencies: jest.fn() }));
jest.mock("expo-task-manager", () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(async () => false),
}));

function dependencies(fetched: FetchedJson, overrides: Partial<EditionDependencies> = {}) {
  const prefetched: string[] = [];
  const written: string[] = [];
  const deps: EditionDependencies = {
    store: {
      read: async () => null,
      write: async (json) => {
        written.push(json);
      },
    },
    fetchEdition: async () => fetched,
    now: Date.UTC(2026, 11, 14, 9, 0),
    clock: { deliveryTime: "06:30", timezone: "Europe/London" },
    log: () => undefined,
    note: () => undefined,
    earlierStore: { read: async () => null, write: async () => undefined },
    textsStore: { read: async () => null, write: async () => undefined },
    fetchTexts: async () => ({ kind: "failed", reason: "no texts in this test" }),
    prefetch: async (url) => {
      prefetched.push(url);
      return true;
    },
    ...overrides,
  };
  return { deps, prefetched, written };
}

describe("the background download", () => {
  it("is defined as a task when the module loads", () => {
    expect(TaskManager.defineTask).toHaveBeenCalledWith(editionDownloadTask, expect.any(Function));
  });

  it("does nothing before a Paper is chosen", async () => {
    mockChosenPaperId = null;
    expect(await runEditionDownload()).toBe(BackgroundTask.BackgroundTaskResult.Success);
    expect(liveDependencies).not.toHaveBeenCalled();
  });

  it("downloads the chosen Paper's Edition and no other", async () => {
    mockChosenPaperId = "world-desk";
    const { deps, written } = dependencies({ kind: "fetched", json: fixture });
    jest.mocked(liveDependencies).mockReturnValueOnce(deps);
    expect(await runEditionDownload()).toBe(BackgroundTask.BackgroundTaskResult.Success);
    // Nobody waits in the background, so the reader's own feeds get longer to answer.
    expect(liveDependencies).toHaveBeenCalledWith("world-desk", backgroundPatience);
    expect(written).toHaveLength(1);
  });

  it("saves today's Edition and keeps its images", async () => {
    const { deps, prefetched, written } = dependencies({ kind: "fetched", json: fixture });
    expect(await runEditionDownload(deps)).toBe(BackgroundTask.BackgroundTaskResult.Success);
    expect(written).toHaveLength(1);
    expect(prefetched.length).toBeGreaterThan(0);
  });

  it("saves the Edition's full texts too (spec 014)", async () => {
    const saved: string[] = [];
    const { deps } = dependencies(
      { kind: "fetched", json: fixture },
      {
        fetchTexts: async () => ({ kind: "fetched", json: fixtureTexts }),
        textsStore: {
          read: async () => null,
          write: async (json) => {
            saved.push(json);
          },
        },
      },
    );
    await runEditionDownload(deps);
    expect(saved.map((json) => JSON.parse(json))).toEqual([{ ...fixtureTexts, textsPath: fixture.textsPath }]);
  });

  it("fetches the images without waiting for the full texts", async () => {
    const { deps, prefetched } = dependencies(
      { kind: "fetched", json: fixture },
      { fetchTexts: () => new Promise(() => undefined) },
    );
    void runEditionDownload(deps);
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
    expect(prefetched).toHaveLength(imageUrlsOf(fixture as unknown as EditionBundle).length);
  });

  it("sets what is left of the week of notifications for a new Edition, and only then", async () => {
    jest.mocked(morningNotification as NonNullable<typeof morningNotification>).downloaded.mockClear();
    await runEditionDownload(dependencies({ kind: "failed", reason: "answered 503" }).deps);
    expect(morningNotification?.downloaded).not.toHaveBeenCalled();
    await runEditionDownload(dependencies({ kind: "fetched", json: fixture }).deps);
    expect(morningNotification?.downloaded).toHaveBeenCalledWith("2026-12-14");
  });

  it("succeeds without saving when offline, and fails when the server does", async () => {
    const offline = dependencies({ kind: "offline", cause: new TypeError("Network request failed") });
    expect(await runEditionDownload(offline.deps)).toBe(BackgroundTask.BackgroundTaskResult.Success);
    expect(offline.written).toHaveLength(0);
    const failed = dependencies({ kind: "failed", reason: "answered 503" });
    expect(await runEditionDownload(failed.deps)).toBe(BackgroundTask.BackgroundTaskResult.Failed);
  });

  it("logs and fails when something throws", async () => {
    const logged: string[] = [];
    const { deps } = dependencies(
      { kind: "fetched", json: fixture },
      {
        fetchEdition: async () => {
          throw new Error("boom");
        },
        log: (message) => logged.push(message),
      },
    );
    expect(await runEditionDownload(deps)).toBe(BackgroundTask.BackgroundTaskResult.Failed);
    expect(logged).toEqual(["The background download of today's Edition failed"]);
  });

  it("registers with iOS once, and logs a refusal", async () => {
    await registerEditionDownload();
    expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledWith(editionDownloadTask, { minimumInterval: 15 });

    jest.mocked(TaskManager.isTaskRegisteredAsync).mockResolvedValueOnce(true);
    jest.mocked(BackgroundTask.registerTaskAsync).mockClear();
    await registerEditionDownload();
    expect(BackgroundTask.registerTaskAsync).not.toHaveBeenCalled();

    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    jest.mocked(TaskManager.isTaskRegisteredAsync).mockRejectedValueOnce(new Error("background tasks are off"));
    await registerEditionDownload();
    expect(error).toHaveBeenCalledWith(
      "The background download of today's Edition could not be registered",
      expect.any(Error),
    );
    error.mockRestore();
  });
});
