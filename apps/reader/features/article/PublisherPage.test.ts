import { describe, expect, it, jest } from "@jest/globals";
import * as WebBrowser from "expo-web-browser";

import { closePublisherPage, showPublisherPage } from "./PublisherPage";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(), dismissBrowser: jest.fn() }));

describe("the publisher's page", () => {
  it("is closed only while it is open, because the browser refuses otherwise", async () => {
    await closePublisherPage();
    expect(WebBrowser.dismissBrowser).not.toHaveBeenCalled();

    let close: () => void = () => undefined;
    jest.mocked(WebBrowser.openBrowserAsync).mockReturnValueOnce(
      new Promise((resolve) => {
        close = () => resolve({ type: "dismiss" as WebBrowser.WebBrowserResultType });
      }),
    );
    const shown = showPublisherPage("https://example.com/story", {});
    jest.mocked(WebBrowser.openBrowserAsync).mockResolvedValueOnce({
      type: "locked" as WebBrowser.WebBrowserResultType,
    });
    await showPublisherPage("https://example.com/story", {});
    await closePublisherPage();
    expect(WebBrowser.dismissBrowser).toHaveBeenCalledTimes(1);

    close();
    await shown;
    await closePublisherPage();
    expect(WebBrowser.dismissBrowser).toHaveBeenCalledTimes(1);
  });

  it("counts as closed when it did not open", async () => {
    jest.mocked(WebBrowser.dismissBrowser).mockClear();
    jest.mocked(WebBrowser.openBrowserAsync).mockRejectedValueOnce(new Error("No browser"));
    await expect(showPublisherPage("https://example.com/story", {})).rejects.toThrow("No browser");
    await closePublisherPage();
    expect(WebBrowser.dismissBrowser).not.toHaveBeenCalled();
  });
});
