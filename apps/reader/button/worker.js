/* global chrome */

const longestMs = 15_000;

/** Sites learn the app's name, as on the iPhone. Only for what the button asks: the reader's own visits stay as they are. */
const named = chrome.declarativeNetRequest.updateSessionRules({
  removeRuleIds: [1],
  addRules: [
    {
      id: 1,
      action: {
        type: "modifyHeaders",
        requestHeaders: [
          { header: "user-agent", operation: "set", value: `Slowpaper/${chrome.runtime.getManifest().version}` },
        ],
      },
      condition: { initiatorDomains: [chrome.runtime.id], resourceTypes: ["xmlhttprequest", "other"] },
    },
  ],
});

/** Who waits to hear where an address leads. A browser hides that from the request itself. */
const waiting = new Map();

chrome.webRequest.onBeforeRedirect.addListener(
  ({ url, redirectUrl, initiator }) => {
    if (initiator === location.origin) {
      waiting.get(url)?.forEach((tell) => tell(redirectUrl));
    }
  },
  { urls: ["https://*/*"] },
);

async function bytesOf(response, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    chunks.push(chunk);
    size += chunk.byteLength;
    // The app refuses a document of more than maxBytes, so the rest needn't come.
    if (size > maxBytes) {
      break;
    }
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

/** One request, without cookies. A redirect isn't followed: the app checks each address before it asks for it. */
async function ask({ url, maxBytes }) {
  await named;
  const signal = AbortSignal.timeout(longestMs);
  const tellers = waiting.get(url) ?? new Set();
  waiting.set(url, tellers);
  let tell;
  const leadsTo = new Promise((resolve, reject) => {
    tell = resolve;
    signal.addEventListener("abort", () => reject(signal.reason));
  });
  leadsTo.catch(() => undefined);
  tellers.add(tell);
  try {
    const headers = { "accept-language": "*" };
    const response = await fetch(url, { headers, credentials: "omit", redirect: "manual", signal });
    if (response.type === "opaqueredirect") {
      return { status: 302, headers: { location: await leadsTo }, body: "" };
    }
    return {
      status: response.status,
      headers: { "content-type": response.headers.get("content-type") ?? "" },
      body: btoa(Array.from(await bytesOf(response, maxBytes), (byte) => String.fromCharCode(byte)).join("")),
    };
  } finally {
    tellers.delete(tell);
    if (tellers.size === 0) {
      waiting.delete(url);
    }
  }
}

chrome.runtime.onMessage.addListener((asked, _sender, answer) => {
  if (!asked.url.startsWith("https://")) {
    answer({ failed: "the button asks only by https" });
    return false;
  }
  ask(asked).then(answer, (cause) => answer({ failed: String(cause) }));
  return true;
});
