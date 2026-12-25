import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isDeclined } from "./DeclinedSites.ts";

describe("isDeclined", () => {
  const sites = ["courier.example", "feeds.shared.example/gazette"];

  it("covers a site and all under it, and no other site that ends the same", () => {
    assert.equal(isDeclined("https://courier.example/feed", sites), true);
    assert.equal(isDeclined("https://rss.courier.example/a/b", sites), true);
    assert.equal(isDeclined("https://mycourier.example/feed", sites), false);
  });

  it("covers one publisher's part of a shared host", () => {
    assert.equal(isDeclined("https://feeds.shared.example/gazette", sites), true);
    assert.equal(isDeclined("https://feeds.shared.example/gazette/sport.xml", sites), true);
    assert.equal(isDeclined("https://feeds.shared.example/gazettes", sites), false);
  });

  it("covers nothing when nobody asked", () => {
    assert.equal(isDeclined("https://courier.example/feed", []), false);
  });

  it("covers nothing that isn't an address", () => {
    assert.equal(isDeclined("courier.example/feed", sites), false);
  });
});
