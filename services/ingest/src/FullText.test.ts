import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TextBlock } from "@slowpaper/core";

import { wholeText } from "./FullText.ts";

const pageUrl = "https://courier.example/news/harbour";

function paragraph(text: string): TextBlock {
  return { kind: "paragraph", runs: [{ text }] };
}

describe("wholeText", () => {
  it("keeps headings, quotes and lists in the publisher's order", () => {
    const html =
      "<p>The wall held.</p><h2>What next</h2><blockquote><p>We were lucky.</p><p>Very.</p></blockquote>" +
      '<ul><li>Repairs</li><li><p>Dredging</p><p>Until May.</p></li></ul><ol start="3"><li>Reopen</li></ol><p>End.</p>';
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

  it("leaves out pictures with their captions, scripts, buttons and WordPress's last line", () => {
    const html =
      '<figure><img src="a.jpg"><figcaption>The wall.</figcaption></figure><p>The wall held.</p>' +
      '<div class="wp-caption"><img src="b.jpg"><p>The quay.</p></div><button>Share</button><script>track()</script>' +
      '<p>The post <a href="/x">Harbour</a> appeared first on <a href="/">The Courier</a>.</p>';
    assert.deepEqual(wholeText(html, pageUrl), [paragraph("The wall held.")]);
  });

  it("leaves out the menus and links NASA's pages put around a story", () => {
    const html =
      '<div class="hds-module wp-block-nasa-blocks-article-intro"><h1>4 min read</h1></div><p>The rover drove on.</p>' +
      '<div class="hds-media hds-module wp-block-image"><p>The rover.</p><img src="a.jpg"></div>' +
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

  it("takes nothing of a story the feed cut short, or without words", () => {
    for (const html of ["<p>The council met on […]</p>", "<p>One.</p><p>Read more</p>", "<p> </p>", ""]) {
      assert.equal(wholeText(html, pageUrl), null, html);
    }
  });
});
