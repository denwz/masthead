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
