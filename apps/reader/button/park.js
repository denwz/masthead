/* global chrome, ExtensionPreprocessingJS */

const parked = "Parked for your next paper.";
const failed = "This page couldn’t be parked. Copy its address and paste it in Slowpaper, under Parked pages.";

/** The longest address the app takes, and enough of a page's words: the app shortens those itself (SharedPage.swift). */
const longestAddress = 2048;
const mostLetters = 1000;

/** Runs in the page, after SharedPage.js, which reads the page's own title and summary. */
function wordsOfPage() {
  let words;
  ExtensionPreprocessingJS.run({ completionFunction: (found) => (words = found) });
  return words;
}

/** What the open page says of itself, or only the tab's title where Chrome lets no extension in, as in a PDF. */
async function pageIn({ id, url, title }) {
  const target = { tabId: id };
  try {
    await chrome.scripting.executeScript({ target, files: ["SharedPage.js"] });
    const [{ result }] = await chrome.scripting.executeScript({ target, func: wordsOfPage });
    return { url: result.url, title: result.title || title, summary: result.summary || null };
  } catch (cause) {
    console.warn("The page couldn't be read, so it is parked with its tab's title", cause);
    return { url, title, summary: null };
  }
}

async function parkOpenPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!/^https?:/.test(tab?.url ?? "")) {
    return failed;
  }
  const { url, title, summary } = await pageIn(tab);
  if (url.length > longestAddress) {
    return failed;
  }
  const at = Date.now();
  const words = { title: title.slice(0, mostLetters), summary: summary?.slice(0, mostLetters) ?? null };
  await chrome.storage.local.set({ [`page-${at}`]: { url, ...words, at } });
  return parked;
}

parkOpenPage()
  .catch((cause) => {
    console.error("The page was not parked", cause);
    return failed;
  })
  .then((line) => {
    document.getElementById("line").textContent = line;
  });
