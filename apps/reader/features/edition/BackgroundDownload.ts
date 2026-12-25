import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

import { backgroundPatience } from "../feeds/AskFeeds";
import { morningNotification } from "../notification/MorningNotification";
import { chosenPaper } from "../shelf/ChosenPaper";
import { keepFullTexts } from "./FullTexts";
import { liveDependencies } from "./LiveDependencies";
import { downloadEdition, type EditionDependencies } from "./OpenEdition";
import { prefetchImages } from "./PrefetchImages";

export const editionDownloadTask = "edition-download";

/** The shortest gap iOS is asked for between downloads; it chooses the real times itself. */
export const editionDownloadIntervalMinutes = 15;

function chosenPaperDependencies(): EditionDependencies | null {
  const paper = chosenPaper.current();
  return paper === null ? null : liveDependencies(paper.id, backgroundPatience);
}

/**
 * One background run: fetch and save today's Edition of the chosen Paper if the saved one is out of date,
 * then its full texts and its images, side by side (spec 007, item 5). Before a Paper is chosen there is nothing to fetch.
 */
export async function runEditionDownload(
  dependencies: EditionDependencies | null = chosenPaperDependencies(),
): Promise<BackgroundTask.BackgroundTaskResult> {
  if (dependencies === null) {
    return BackgroundTask.BackgroundTaskResult.Success;
  }
  try {
    const download = await downloadEdition(dependencies);
    if (download.outcome === "saved") {
      await morningNotification?.downloaded(download.bundle.date);
      await Promise.all([
        keepFullTexts(download.bundle, dependencies),
        prefetchImages(download.bundle, dependencies.prefetch, dependencies.note),
      ]);
    }
    return download.outcome === "failed"
      ? BackgroundTask.BackgroundTaskResult.Failed
      : BackgroundTask.BackgroundTaskResult.Success;
  } catch (cause) {
    dependencies.log("The background download of today's Edition failed", cause);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
}

TaskManager.defineTask(editionDownloadTask, () => runEditionDownload());

/** Asks iOS to run the download from time to time (spec 005, item 5, decision 4). */
export async function registerEditionDownload(): Promise<void> {
  try {
    if (!(await TaskManager.isTaskRegisteredAsync(editionDownloadTask))) {
      await BackgroundTask.registerTaskAsync(editionDownloadTask, {
        minimumInterval: editionDownloadIntervalMinutes,
      });
    }
  } catch (cause) {
    console.error("The background download of today's Edition could not be registered", cause);
  }
}
