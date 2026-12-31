navigator.serviceWorker?.register("/worker.js").catch((cause) => {
  console.error("This browser couldn't keep the app for offline reading", cause);
});
