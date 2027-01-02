import { describe, expect, it } from "@jest/globals";

import { licenceOn } from "./PageLicence";
import { readPage } from "./ReadPage";

const url = "https://courier.example/news/harbour";
const by = "https://creativecommons.org/licenses/by/3.0/";
const words = "The harbour wall held through the night, although the water stood higher than in any year. ";
const story = Array.from({ length: 8 }, (_, hour) => `<p>${words}That was hour ${hour}.</p>`).join("");

async function licenceIn(around: string, inside = ""): Promise<unknown> {
  const page = await readPage(`<html><body><article>${inside}${story}</article>${around}</body></html>`, url, null);
  return page.kind === "whole" ? page.licence : page;
}

describe("licenceOn", () => {
  it.each([
    [by, "CC BY 3.0"],
    ["http://creativecommons.org/licenses/by-nc-sa/4.0/deed.en", "CC BY-NC-SA 4.0"],
    ["https://creativecommons.org/publicdomain/zero/1.0/", "CC0 1.0"],
    ["https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/", "Open Government Licence v3.0"],
  ])("names %s", (address, name) => {
    expect(licenceOn([address, address], url)).toEqual({ name, url: address.replace("http:", "https:") });
  });

  it.each([
    ["none", []],
    ["one it doesn't know", ["https://courier.example/terms"]],
    ["one of another site with the same words", ["https://creativecommons.org.example/licenses/by/4.0/"]],
    ["two that differ", [by, "https://creativecommons.org/licenses/by-nd/3.0/"]],
    ["one it knows and one it doesn't", [by, "/terms"]],
  ])("is null for %s", (_, named) => {
    expect(licenceOn(named, url)).toBeNull();
  });

  it("takes a licence from the publisher's terms where its pages name none", () => {
    expect(licenceOn([by], "https://theconversation.com/the-wall-1")).toMatchObject({ name: "CC BY-ND 4.0" });
  });
});

describe("the licence of a page", () => {
  it("is the one the page gives for itself, in a link or in its head", async () => {
    await expect(licenceIn(`<footer><a rel="license" href="${by}">CC</a></footer>`)).resolves.toMatchObject({
      name: "CC BY 3.0",
    });
    await expect(licenceIn(`<link rel="License" href="${by}">`)).resolves.toMatchObject({ name: "CC BY 3.0" });
  });

  const link = `<a rel="license" href="${by}">CC</a>`;

  it.each([
    ["a picture's", `<figure><img src="a.jpg"><figcaption>${link}</figcaption></figure>`],
    ["a picture's in a box of its own", `<div class="wp-caption"><img src="a.jpg"><p>Photo: ${link}</p></div>`],
    ["named in a sentence about a picture", `<p>The photo above is by Ida Pell, under ${link}.</p>`],
  ])("is not %s in the story", async (_, inside) => {
    await expect(licenceIn("", inside)).resolves.toBeNull();
  });

  it.each([
    ["at the foot of another story", `<article><h2>Next</h2><footer>${link}</footer></article>`],
    ["beside the story", `<aside><footer>${link}</footer></aside>`],
    ["in a footer before the page's own", `<div><footer>${link}</footer></div><footer>The Courier</footer>`],
    ["an icon's", `<footer>© The Courier. All rights reserved. Icons by Ida Pell, ${link}</footer>`],
    ["an icon's, after words on two lines", `<footer>All rights\n  reserved.&nbsp;Icons: ${link}</footer>`],
    ["an icon's, after words in capitals", `<footer>TÜM&nbsp;HAKLARI SAKLIDIR. ${link}</footer>`],
    ["one that the page only links to", `<footer><a href="${by}">About this licence</a></footer>`],
  ])("is not %s", async (_, around) => {
    await expect(licenceIn(around)).resolves.toBeNull();
  });
});
