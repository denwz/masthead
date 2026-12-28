import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { wholeSentences } from "./Sentences.ts";

/** The first sentence, as the longest part of a text shorter than all of it. */
function first(text: string): string | null {
  return wholeSentences(text, (part) => part.length < text.length);
}

const whole = (): boolean => true;

describe("wholeSentences", () => {
  it("prints as many sentences as fit, and never part of one", () => {
    const text = "The bay froze. Ferries stopped at noon. Nobody was hurt.";
    const within = (characters: number): string | null => wholeSentences(text, (part) => part.length <= characters);
    assert.equal(within(56), text);
    assert.equal(within(55), "The bay froze. Ferries stopped at noon.");
    assert.equal(within(38), "The bay froze.");
    assert.equal(within(13), null);
  });

  it("prints a text without a full stop whole or not at all", () => {
    assert.equal(wholeSentences("New rules for food shops", whole), "New rules for food shops");
    assert.equal(first("New rules for food shops"), null);
  });

  it("leaves off an end that breaks off in the middle of a sentence", () => {
    assert.equal(wholeSentences("The bay froze. After the storm,", whole), "The bay froze.");
    for (const text of ["After the storm,", "The council decided:", "The harbour –", "The harbour, which; "]) {
      assert.equal(wholeSentences(text, whole), null, text);
    }
  });

  it("keeps the quotation mark or bracket that closes a sentence", () => {
    assert.equal(first("“We are ready.” The minister left."), "“We are ready.”");
    assert.equal(first("(It was late.) “Who is there?” she asked."), "(It was late.)");
    assert.equal(first("«Nous partons !» Le maire est venu."), "«Nous partons !»");
  });

  it("ends at a question or an exclamation, but not when the sentence goes on", () => {
    assert.equal(first("Who pays? The city does."), "Who pays?");
    assert.equal(first("“Who pays?” asked the mayor of the city."), null);
    assert.equal(first("It rained… and then it stopped."), null);
  });

  it("doesn't take the full stop of a short form for an end", () => {
    for (const text of [
      "Dr. Adaeze Obi leads the team",
      "Interviews with J. K. Osei and others",
      "The U.S. Senate votes today",
      "A Ph.D. Candidate writes",
      "Der Rat tagt am 3. Oktober in Kiel",
      "Der Rat, z. B. Kiel, tagt",
      "Volgens dhr. De Boer is het klaar",
      "Selon M. Dupont et Mme. Leroy",
      "Prof. Dr. Yılmaz ile Sn. Demir",
      "Open since Sept. 5 at No. 12",
    ]) {
      assert.equal(first(text), null, text);
    }
  });

  it("ends after a year or another long number", () => {
    assert.equal(first("The mine closed in 2024. The town stayed."), "The mine closed in 2024.");
    assert.equal(first("It cost 1,500. The town paid."), "It cost 1,500.");
  });

  it("knows the ends of sentences in other scripts", () => {
    assert.equal(first("هل ينجح؟ نعم بالتأكيد."), "هل ينجح؟");
    assert.equal(first("बारिश हुई। नदी भर गई।"), "बारिश हुई।");
    assert.equal(first("今日は雨です。明日は晴れます。"), "今日は雨です。");
    assert.equal(first("「雨です。」明日は晴れます。"), "「雨です。」");
  });
});
