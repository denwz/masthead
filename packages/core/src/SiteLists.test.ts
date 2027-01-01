import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseSiteLists, type PublishedSiteLists, siteListsVersion } from "./SiteLists.ts";

const site = {
  url: "https://courier.example/rss",
  name: "The Courier",
  publisher: "Courier Group",
  language: "en",
  about: "Regional, the harbour",
  small: false,
  ticked: true,
  termsRead: "2027-01-01",
};
const lists: PublishedSiteLists = { version: siteListsVersion, name: "1f2e3d", countries: { NL: [site], TV: [] } };

describe("parseSiteLists", () => {
  it("reads the lists back as they were written, and leaves out what this build doesn't know", () => {
    const json: unknown = JSON.parse(JSON.stringify({ ...lists, countries: { NL: [{ ...site, new: 1 }], TV: [] } }));
    assert.deepEqual(parseSiteLists(json), { ok: true, lists });
  });

  it("refuses another version and a site with something missing, and says where", () => {
    const reasonOf = (json: unknown) => {
      const result = parseSiteLists(json);
      return result.ok ? null : result.reason;
    };
    assert.equal(reasonOf({ ...lists, version: 2 }), "lists.version is not 1");
    assert.equal(reasonOf({ ...lists, name: undefined }), "lists.name is not text");
    for (const field of ["url", "name", "publisher", "language", "about", "termsRead"]) {
      const without = { ...site, [field]: undefined };
      assert.equal(
        reasonOf({ ...lists, countries: { NL: [site, without] } }),
        `lists.countries.NL[1].${field} is not text`,
      );
    }
    for (const field of ["small", "ticked"]) {
      assert.equal(
        reasonOf({ ...lists, countries: { NL: [{ ...site, [field]: "yes" }] } }),
        `lists.countries.NL[0].${field} is not true or false`,
      );
    }
  });
});
