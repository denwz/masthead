import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TextBlock } from "./FullText.ts";
import { storyNodes } from "./testing/StoryNodes.ts";
import { stopsShort, wholeStory } from "./WholeStory.ts";

const pageUrl = "https://courier.example/news/harbour";

function paragraph(text: string): TextBlock {
  return { kind: "paragraph", runs: [{ text }] };
}

function wholeText(html: string, url: string): TextBlock[] | null {
  return wholeStory(storyNodes(html), url);
}

describe("wholeStory", () => {
  it("keeps headings, quotes and lists in the publisher's order", () => {
    const html =
      "<p>The wall held.</p><h2>What next</h2><blockquote><p>We were lucky.</p><p>Very.</p></blockquote>" +
      '<ul>\n<li>Repairs</li>\n<li><p>Dredging</p><p>Until May.</p></li></ul><ol start="3"><li>Reopen</li></ol><p>End.</p>';
    assert.deepEqual(wholeText(html, pageUrl), [
      paragraph("The wall held."),
      { kind: "heading", runs: [{ text: "What next" }] },
      { kind: "quote", runs: [{ text: "We were lucky." }] },
      { kind: "quote", runs: [{ text: "Very." }] },
      { kind: "item", marker: "•", runs: [{ text: "Repairs" }] },
      { kind: "item", marker: "•", runs: [{ text: "Dredging" }] },
      { kind: "item", runs: [{ text: "Until May." }] },
      { kind: "item", marker: "3.", runs: [{ text: "Reopen" }] },
      paragraph("End."),
    ]);
  });

  it("passes over a break before the first word", () => {
    assert.deepEqual(wholeText("<p><br>The wall held.</p>", pageUrl), [paragraph("The wall held.")]);
  });

  it("takes no list that has words or other elements outside its items", () => {
    assert.equal(wholeText("<ul>First<li>Repairs</li></ul><p>End.</p>", pageUrl), null);
    assert.equal(wholeText("<ul><p>First</p><li>Repairs</li></ul><p>End.</p>", pageUrl), null);
  });

  it("puts marks around a short quote, and no second line between links that a space parts", () => {
    const url = "https://courier.example/";
    assert.deepEqual(wholeText('<p>It <q>held</q>: <a href="/a">wall</a><a href="/b"> quay</a></p>', pageUrl), [
      {
        kind: "paragraph",
        runs: [{ text: "It “held”: " }, { text: "wall", url: `${url}a` }, { text: " quay", url: `${url}b` }],
      },
    ]);
  });

  it("drops the address of a raised figure when the app must not open it", () => {
    assert.deepEqual(wholeText('<p>Held<sup><a href="#note"><b>2</b></a></sup></p>', pageUrl), [paragraph("Held²")]);
  });

  it("leaves out a picture that stands in a paragraph of its own above its caption", () => {
    const html =
      '<div class="wp-caption"><p><img src="a.jpg"></p><p class="wp-caption-text">The wall</p></div><p>It held.</p>';
    assert.deepEqual(wholeText(html, pageUrl), [paragraph("It held.")]);
  });

  it("doesn't hide a fault of its own as a story that isn't whole", () => {
    const broken = {
      tag: "p",
      children: [],
      get attributes(): never {
        throw new RangeError("broken");
      },
    };
    assert.throws(() => wholeStory([broken], pageUrl), RangeError);
  });

  it("sets a pull quote apart, so that a line the story repeats doesn't read as a slip", () => {
    assert.deepEqual(wholeText('<p>We were lucky.</p><p class="pull-quote">We were lucky.</p>', pageUrl), [
      paragraph("We were lucky."),
      { kind: "quote", runs: [{ text: "We were lucky." }] },
    ]);
  });

  it("keeps emphasis and links, with whole addresses, and drops links the app must not open", () => {
    const html =
      '<p>Read <a href="/plan">the <em>whole</em> plan</a>, <strong>today</strong>, ' +
      '<a href="#top">above</a> or <a href="javascript:alert(1)">here</a>.</p>';
    const url = "https://courier.example/plan";
    assert.deepEqual(wholeText(html, pageUrl), [
      {
        kind: "paragraph",
        runs: [
          { text: "Read " },
          { text: "the ", url },
          { text: "whole", em: true, url },
          { text: " plan", url },
          { text: ", " },
          { text: "today", strong: true },
          { text: ", above or here." },
        ],
      },
    ]);
  });

  it("reads spaces and line breaks as a browser does, and two breaks as a new paragraph", () => {
    assert.deepEqual(wholeText("One\n  two<br>three<br><br>four<hr>five", pageUrl), [
      paragraph("One two\nthree"),
      paragraph("four"),
      paragraph("five"),
    ]);
  });

  it("puts two links that touch on lines of their own", () => {
    const [block] =
      wholeText('<p><a href="/a">Record Group 95</a><a href="/b">Series: Photographs</a></p>', pageUrl) ?? [];
    assert.deepEqual(
      block?.runs.map((run) => run.text),
      ["Record Group 95\n", "Series: Photographs"],
    );
  });

  it("writes small figures as such, and ordinals on the line", () => {
    assert.deepEqual(wholeText("<p>CO<sub>2</sub> fell by 10<sup>6</sup> on the 5<sup>th</sup></p>", pageUrl), [
      paragraph("CO₂ fell by 10⁶ on the 5th"),
    ]);
  });

  it("keeps the link of a raised figure, such as a footnote's", () => {
    const html = '<p>It held<sup><a href="https://courier.example/note">1</a></sup></p>';
    assert.deepEqual(wholeText(html, pageUrl)?.[0]?.runs, [
      { text: "It held" },
      { text: "¹", url: "https://courier.example/note" },
    ]);
  });

  it("leaves out pictures with their captions, buttons and WordPress's last line", () => {
    const html =
      '<figure><img src="a.jpg"><figcaption>The wall.</figcaption></figure><p>The wall held.</p>' +
      '<div class="wp-caption"><img src="b.jpg"><p class="wp-caption-text">The quay.</p></div><button>Share</button>' +
      '<div class="caption caption-center"><div><img src="d.jpg"><p class="caption-text">The pier.</p></div></div>' +
      '<noscript> <img src="c.jpg"> </noscript><nav><ul><li>More</li></ul></nav>' +
      '<p>The post <a href="/x">Harbour</a> appeared first on <a href="/">The Courier</a>.</p>';
    assert.deepEqual(wholeText(html, pageUrl), [paragraph("The wall held.")]);
  });

  it("passes over an empty paragraph, whatever an editor's tools noted on it", () => {
    assert.deepEqual(wholeText("<p>It held.</p><p data-ogsc='black'></p>", pageUrl), [paragraph("It held.")]);
  });

  it("leaves out a heading that is only a picture's file name", () => {
    const html = '<h3><a href="/file/1">img_3745.jpg</a></h3><p>It held.</p><h3>What is a .jpg?</h3><p>A picture.</p>';
    assert.deepEqual(
      wholeText(html, pageUrl)?.map((block) => block.kind),
      ["paragraph", "heading", "paragraph"],
    );
  });

  it("leaves out the menus and links NASA's pages put around a story", () => {
    const html =
      '<div class="hds-module wp-block-nasa-blocks-article-intro"><h1>4 min read</h1></div><p>The rover drove on.</p>' +
      '<div class="hds-media hds-module wp-block-image"><img src="a.jpg"><figcaption>The rover.</figcaption></div>' +
      '<div class="hds-topic-cards wp-block-nasa-blocks-topic-cards"><h2>Keep Exploring</h2></div>';
    assert.deepEqual(wholeText(html, pageUrl), [paragraph("The rover drove on.")]);
  });

  it("takes nothing of a story that holds something the paper can't show", () => {
    for (const part of [
      "<table><tr><td>1</td></tr></table>",
      '<iframe src="https://video.example"></iframe>',
      "<figure><video></video></figure>",
      "<figure><blockquote>Words</blockquote></figure>",
      "<figure>Words alone</figure>",
      '<blockquote class="twitter-tweet"><p>Words</p></blockquote>',
      '<blockquote class="mastodon-embed"><a href="https://m.example/1">Post</a></blockquote>',
      '<div class="flourish-embed" data-src="visualisation/1"></div>',
      '<div class="fb-post" data-href="https://social.example/1"></div>',
      '<div data-chart="1"></div>',
      '<script src="https://code.example/1.js"></script>',
      '<noscript><iframe src="https://video.example"></iframe></noscript>',
      '<figure><img src="a.jpg"><p>Words</p></figure>',
      '<figure><img src="a.jpg"><ul><li>Words</li></ul></figure>',
      '<p>x<sup><a href="/1">1</a><a href="/2">2</a></sup></p>',
      "<div>".repeat(10_000),
      '<div class="mytube"><p>This embed will serve content from elsewhere</p></div>',
      '<div class="wp-block-nasa-blocks-timeline"><p>1969</p></div>',
      "<ul><li>One<ul><li>Two</li></ul></li></ul>",
      "<ul>Loose words<li>One</li></ul>",
      "<ul><p>One</p></ul>",
      "<p>x<sup>note</sup></p>",
      "<math><mi>x</mi></math>",
      "<pre>code</pre>",
    ]) {
      assert.equal(wholeText(`<p>Before.</p>${part}<p>After.</p>`, pageUrl), null, part);
    }
  });

  it("takes nothing of a story whose picture, caption, menu or button was left open and took in the rest", () => {
    for (const open of ["<figure><img>", "<figure><img><figcaption>The wall.", '<div class="wp-caption"><img>']) {
      assert.equal(wholeText(`<p>Before.</p>${open}<p>After.</p>`, pageUrl), null, open);
    }
    assert.equal(wholeText("<p>Before.</p><nav><ul><li>More</li></ul><p>After.</p>", pageUrl), null);
    assert.equal(wholeText("<p>Before.</p><button>Share<p>After.</p>", pageUrl), null);
  });

  it("takes nothing of a story the feed cut short, or without words", () => {
    for (const html of ["<p>The council met on […]</p>", "<p>One.</p><p>Read more</p>", "<p> </p>", ""]) {
      assert.equal(wholeText(html, pageUrl), null, html);
    }
  });
});

describe("stopsShort", () => {
  const says = (text: string): boolean => stopsShort([{ kind: "paragraph", runs: [{ text }] }]);

  it("knows words that end in the middle of a sentence, or point to the rest", () => {
    for (const text of [
      "He is charged,",
      "[complete transcription at link]",
      "[transcript at link}",
      "The rest is at the link.",
    ]) {
      assert.ok(says(text), text);
    }
  });

  it("takes any other end for the end", () => {
    for (const text of ["It held.", "(Initialed) HST", "rory@eff.org", "[a note in the margin]", "Look at the link"]) {
      assert.ok(!says(text), text);
    }
    assert.ok(!stopsShort([]));
  });
});
