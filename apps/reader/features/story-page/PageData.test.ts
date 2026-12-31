import { describe, expect, it } from "@jest/globals";

import { pageData } from "./PageData";

function script(data: string): string {
  return `<script type="application/ld+json" class="data">${data}</script>`;
}

describe("pageData", () => {
  it("names every author of the story, and nobody else on the page", () => {
    const html =
      script('{"@type":"Person","name":"The Editor"}') +
      script(
        '{"@graph":[{"@type":"WebSite","author":"The Courier"},{"@type":["NewsArticle"],"author":' +
          '[{"@type":"Person","name":"Ada Vries"},{"name":"Jan O&#39;Brien"},"Mia Berg"]}]}',
      );
    expect(pageData(html).authors).toEqual(["Ada Vries", "Jan O'Brien", "Mia Berg"]);
  });

  it("takes no address or account for a name", () => {
    const author = '["https://courier.example/ada","jdevries",{"name":" "},{"@id":"#ada"},null]';
    expect(pageData(script(`{"@type":"BlogPosting","author":${author}}`)).authors).toEqual([]);
  });

  it("takes the publisher and its desks for no author", () => {
    const story = (author: string) =>
      script(`{"@type":"NewsArticle","author":[${author}],"publisher":{"@type":"Organization","name":"The Courier"}}`);
    expect(pageData(story('"The Courier",{"name":"The Courier News Desk"}')).authors).toEqual([]);
    expect(pageData(story('"Ada Vries","The Courier"')).authors).toEqual(["Ada Vries"]);
  });

  it("reads the page's copy of the story, also with broken lines and tags in it", () => {
    const html = script('{"@type":"NewsArticle","articleBody":"<p>The wall\n held.</p> It \\"stood\\" &amp; stayed."}');
    expect(pageData(html).copy.replace(/\s+/g, " ").trim()).toBe('The wall held. It "stood" & stayed.');
  });

  it.each(["", script("{broken"), script("[1, null]"), script('{"@type":"NewsArticle"}')])(
    "finds nothing in %j",
    (html) => {
      expect(pageData(html)).toEqual({ authors: [], copy: "" });
    },
  );
});
