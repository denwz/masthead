import { describe, expect, it } from "@jest/globals";

import { askableUrl, fetchableUrl, isPublicPage, typedUrl } from "./PublicAddress";

const homeNetwork = [
  "https://192.168.1.1/",
  "https://10.0.0.1/rss",
  "https://0x7f.1/",
  "https://2130706433/",
  "https://１２７.0.0.1/",
  "https://[::1]/",
  "https://[::ffff:192.168.1.1]/",
  "https://localhost/",
  "https://localhost./",
  "https://router.local../",
  "https://fritz.box/",
  "https://router/",
  "https://printer.local/",
  "https://nas.home.arpa/",
  "https://service.internal/",
];

describe("fetchableUrl", () => {
  it("takes an https address on the open internet, without its fragment", () => {
    expect(fetchableUrl("https://Courier.example/feed?id=1#top")).toBe("https://courier.example/feed?id=1");
    expect(fetchableUrl("/feed", "https://courier.example/news/")).toBe("https://courier.example/feed");
  });

  it.each(homeNetwork)("refuses %s, which may be in the reader's home", (address) => {
    expect(fetchableUrl(address)).toBeNull();
  });

  it.each(["http://courier.example/", "ftp://courier.example/", "javascript:alert(1)", "data:text/plain,x", "not one"])(
    "refuses %s, which is not https",
    (address) => {
      expect(fetchableUrl(address)).toBeNull();
    },
  );

  it("refuses an address with a name or password in it", () => {
    expect(fetchableUrl("https://reader:secret@courier.example/")).toBeNull();
    expect(fetchableUrl("https://reader@courier.example/")).toBeNull();
    expect(fetchableUrl("https://:secret@courier.example/")).toBeNull();
  });

  it("refuses an address longer than any page has", () => {
    expect(fetchableUrl(`https://courier.example/${"a".repeat(3_000)}`)).toBeNull();
  });
});

describe("askableUrl", () => {
  it("asks by https where a site still says http", () => {
    expect(askableUrl("http://feeds.courier.example/news")).toBe("https://feeds.courier.example/news");
  });

  it("does not make another scheme, or a home address, askable", () => {
    expect(askableUrl("file:///etc/passwd")).toBeNull();
    expect(askableUrl("http://192.168.1.1/")).toBeNull();
    expect(askableUrl("http://")).toBeNull();
  });
});

describe("typedUrl", () => {
  it("needs only the site's name", () => {
    expect(typedUrl(" nos.nl ")).toBe("https://nos.nl/");
    expect(typedUrl("bianet.org/rss/bianet")).toBe("https://bianet.org/rss/bianet");
    expect(typedUrl("HTTP://nos.nl")).toBe("https://nos.nl/");
  });

  it("takes a name in any script", () => {
    expect(typedUrl("новости.рф")).toBe("https://xn--b1amnebsh.xn--p1ai/");
  });

  it("refuses what is no site", () => {
    for (const typed of ["", "news", "my favourite site", "mailto:desk@courier.example", "ftp://courier.example"]) {
      expect(typedUrl(typed)).toBeNull();
    }
  });
});

describe("isPublicPage", () => {
  it("lets a story open by http, but not at home", () => {
    expect(isPublicPage("http://courier.example/1")).toBe(true);
    expect(isPublicPage("http://192.168.1.1/reboot")).toBe(false);
  });
});
