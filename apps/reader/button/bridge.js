/* global chrome */

// Runs only in Slowpaper's own pages (manifest.json), so no other website can ask the button for anything.
document.documentElement.dataset.slowpaperButton = chrome.runtime.getManifest().version;

window.addEventListener("message", (event) => {
  const [port] = event.ports;
  if (event.source !== window || event.data?.slowpaperAsks === undefined || port === undefined) {
    return;
  }
  // After an update of the button, a page that was already open can't reach it and has to be opened again.
  Promise.resolve()
    .then(() => chrome.runtime.sendMessage(event.data.slowpaperAsks))
    .catch((cause) => ({ failed: String(cause) }))
    .then((answer) => port.postMessage(answer));
});

/** Hands the pages that were parked to the app, which looks for them in the page's own storage (SharedInbox.web.ts). */
async function handOver() {
  for (const [name, page] of Object.entries(await chrome.storage.local.get())) {
    try {
      localStorage.setItem(`slowpaper.shared.${name}`, JSON.stringify(page));
    } catch (cause) {
      console.error("A parked page stays with the button until this page opens again", cause);
      continue;
    }
    await chrome.storage.local.remove(name);
  }
}

function handOverNow() {
  handOver().catch((cause) => console.error("The button couldn't hand over the parked pages", cause));
}

handOverNow();
chrome.storage.onChanged.addListener(handOverNow);
