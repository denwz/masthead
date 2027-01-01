import { describe, expect, it } from "@jest/globals";

import { pageData } from "./PageData";

describe("pageData", () => {
  it("names every author of the story, and nobody else on the page", () => {
    const data = [
      '{"@type":"Person","name":"The Editor"}',
      '{"@graph":[{"@type":"WebSite","author":"The Courier"},{"@type":["NewsArticle"],"author":' +
        '[{"@type":"Person","name":"Ada Vries"},{"name":"Jan O&#39;Brien"},"Mia Berg"]}]}',
    ];
    expect(pageData(data).authors).toEqual(["Ada Vries", "Jan O'Brien", "Mia Berg"]);
  });

  it("takes no address or account for a name", () => {
    const author = '["https://courier.example/ada","jdevries",{"name":" "},{"@id":"#ada"},null]';
    expect(pageData([`{"@type":"BlogPosting","author":${author}}`]).authors).toEqual([]);
  });

  it("takes the publisher and its desks for no author", () => {
    const story = (author: string) =>
      `{"@type":"NewsArticle","author":[${author}],"publisher":{"@type":"Organization","name":"The Courier"}}`;
    expect(pageData([story('"The Courier",{"name":"The Courier News Desk"}')]).authors).toEqual([]);
    expect(pageData([story('"Ada Vries","The Courier"')]).authors).toEqual(["Ada Vries"]);
  });

  it("reads the page's copy of the story, also with broken lines and tags in it", () => {
    const data = '{"@type":"NewsArticle","articleBody":"<p>The wall\n held.</p> It \\"stood\\" &amp; stayed."}';
    expect(pageData([data]).copy.replace(/\s+/g, " ").trim()).toBe('The wall held. It "stood" & stayed.');
  });

  it.each(["", "{broken", "[1, null]", '{"@type":"NewsArticle"}'])("finds nothing in %j", (data) => {
    expect(pageData([data])).toEqual({ authors: [], copy: "" });
  });
});
