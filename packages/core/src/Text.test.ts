import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  articleStandfirst,
  containsPhrase,
  hamming,
  isUsableStandfirst,
  jaccard,
  simhash,
  terms,
  tokens,
  truncationMark,
} from "./Text.ts";

describe("tokens", () => {
  it("keeps vowel signs and other marks inside the word", () => {
    assert.deepEqual(tokens("दिल्ली में भूकंप"), ["दिल्ली", "में", "भूकंप"]);
    assert.deepEqual(tokens("தமிழ்நாடு செய்திகள்"), ["தமிழ்நாடு", "செய்திகள்"]);
  });

  it("writes an accented letter one way, however the feed composed it", () => {
    assert.deepEqual(tokens("Zu\u0308rich"), ["z\u00fcrich"]);
  });

  it("writes the Turkish i, dotted, dotless or capital, as one letter", () => {
    assert.deepEqual(tokens("İstanbul ISPARTA ısparta"), ["istanbul", "isparta", "isparta"]);
  });

  it("leaves out Arabic and Hebrew vowel signs and marks, which most writers do", () => {
    assert.deepEqual(tokens("مُحَمَّد محمدؐ قائداعظمؒ خانه\u0654 اللهٖ هٰذا قالۖ"), [
      ...tokens("محمد محمد قائداعظم خانه الله هذا قال"),
    ]);
    assert.deepEqual(tokens("قا\u06dfل قا\u06e7ل قا\u06e8ل قا\u06eaل"), ["قال", "قال", "قال", "قال"]);
    assert.deepEqual(tokens("שָׁלוֹם בֵּיתֿ כׇּל אׄבׅ שַׂר"), ["שלום", "בית", "כל", "אב", "שר"]);
  });

  it("writes the Arabic letters that stand for one another as one", () => {
    assert.deepEqual(tokens("إيران أيضًا آب"), tokens("ايران ایضا اب"));
    assert.deepEqual(tokens("ٱلله علی کتاب"), tokens("الله علي كتاب"));
  });

  it("keeps the Arabic ى and ي apart, which make two words of on and Ali", () => {
    assert.equal(containsPhrase("زلزال يؤثر على المغرب", "علي"), false);
    assert.equal(containsPhrase("زلزال يؤثر على المغرب", "على"), true);
  });

  it("leaves out the invisible joiners and the stretched line inside a word", () => {
    assert.deepEqual(tokens("ರ\u200d್ಯಾಲಿ क्\u200cष"), ["ರ್ಯಾಲಿ", "क्ष"]);
    assert.deepEqual(tokens("র\u200c্যাব র\u200d্যাব"), ["র্যাব", "র্যাব"]);
    assert.deepEqual(tokens("خبـــر"), ["خبر"]);
  });

  it("reads the wide letters of East Asian type as ordinary ones", () => {
    assert.deepEqual(tokens("ＡＩ ２０２７ ﾆｭｰｽ"), ["ai", "2027", "ニュース"]);
  });

  it("does not take a mark without a letter for a word", () => {
    assert.deepEqual(tokens("I ❤️ news, step 1️⃣"), ["i", "news", "step", "1"]);
  });
});

describe("terms", () => {
  it("keeps the significant words, lowercased, without punctuation or stopwords", () => {
    assert.deepEqual([...terms("The Harbour reopens after the storm: boats return!")].sort(), [
      "boat",
      "harbour",
      "reopen",
      "return",
      "storm",
    ]);
  });

  it("drops very short tokens and keeps numbers and accented letters", () => {
    assert.deepEqual([...terms("EU to cut 2027 tariffs in Zürich")].sort(), ["2027", "cut", "tariff", "zürich"]);
  });

  it("folds simple plurals and leaves double s alone", () => {
    assert.deepEqual([...terms("Ministers address storms")].sort(), ["address", "minister", "storm"]);
  });

  it("is empty for text with no significant words", () => {
    assert.equal(terms("It is in the of").size, 0);
  });
});

describe("simhash", () => {
  const story = "Fishing boats returned to the inner harbour on Sunday, eight weeks after the October storm closed it";

  it("gives identical text the same fingerprint", () => {
    assert.deepEqual(simhash(story), simhash(story));
    assert.equal(hamming(simhash(story), simhash(story)), 0);
  });

  it("keeps near-identical text close and different text far", () => {
    const nearly = simhash(`${story}.`.replace("Sunday", "Sunday morning"));
    const different = simhash(
      "The central bank raised interest rates by a quarter point to slow inflation in the spring",
    );
    assert.ok(hamming(simhash(story), nearly) <= 6);
    assert.ok(hamming(simhash(story), different) > 12);
  });

  it("is a pair of unsigned 32-bit halves", () => {
    for (const half of simhash(story)) {
      assert.ok(Number.isInteger(half) && half >= 0 && half < 2 ** 32);
    }
    assert.deepEqual(simhash(""), [0, 0]);
  });
});

describe("jaccard", () => {
  it("is the shared share of two term sets", () => {
    assert.equal(jaccard(new Set(["a", "b", "c"]), new Set(["b", "c", "d"])), 0.5);
    assert.equal(jaccard(new Set(["a"]), new Set(["b"])), 0);
    assert.equal(jaccard(new Set(), new Set()), 0);
  });
});

describe("usable standfirst", () => {
  const title = "Harbour reopens after storm repairs";
  const standfirst = "Fishing boats returned to the inner harbour on Sunday, eight weeks after the storm closed it.";

  it("needs 80 characters", () => {
    assert.equal(isUsableStandfirst({ title, standfirst: "x".repeat(80), excerptTruncated: false }), true);
    assert.equal(isUsableStandfirst({ title, standfirst: "x".repeat(79), excerptTruncated: false }), false);
  });

  it("is not missing, not the headline again and not cut short", () => {
    assert.equal(isUsableStandfirst({ title, standfirst: null, excerptTruncated: false }), false);
    assert.equal(isUsableStandfirst({ title, standfirst, excerptTruncated: true }), false);
    const long = "y".repeat(90);
    assert.equal(isUsableStandfirst({ title: long, standfirst: long.toUpperCase(), excerptTruncated: false }), false);
    assert.equal(isUsableStandfirst({ title, standfirst, excerptTruncated: false }), true);
  });
});

describe("containsPhrase", () => {
  it("matches whole words, ignoring case and simple plurals", () => {
    assert.equal(containsPhrase("Elections called in Varnia", "election"), true);
    assert.equal(containsPhrase("A new tram line", "Tram Line"), true);
    assert.equal(containsPhrase("Trains delayed by rain", "rain"), true);
    assert.equal(containsPhrase("Trains delayed", "rain"), false);
    assert.equal(containsPhrase("Line of trams", "tram line"), false);
  });

  it("keeps short words such as AI", () => {
    assert.equal(containsPhrase("New AI rules agreed", "AI"), true);
  });

  it("finds a word whatever its capital looks like", () => {
    assert.equal(containsPhrase("İstanbul'da deprem", "istanbul"), true);
    assert.equal(containsPhrase("İstanbul'da deprem", "ISTANBUL"), true);
    assert.equal(containsPhrase("Irak'ta seçim", "ırak"), true);
    assert.equal(containsPhrase("Землетрясение в Москве", "землетрясение"), true);
    assert.equal(containsPhrase("Εκλογές στην Αθήνα", "ΕΚΛΟΓΈΣ"), true);
  });

  it("matches whole words only in every script that puts spaces between them", () => {
    assert.equal(containsPhrase("दिल्ली में भूकंप", "दिल्ली"), true);
    assert.equal(containsPhrase("दिल्ली में भूकंप", "दिल"), false);
    assert.equal(containsPhrase("زلزال في المغرب", "زلزال"), true);
    assert.equal(containsPhrase("زلزال في المغرب", "زلز"), false);
    assert.equal(containsPhrase("کتاب\u200cهای تازه", "کتاب"), true);
    assert.equal(containsPhrase("می\u200cخواهد", "می\u200cخواهد"), true);
    assert.equal(containsPhrase("İstanbul'da depremde", "deprem"), false);
    assert.equal(containsPhrase("대통령 선거", "대통령"), true);
  });

  it("matches anywhere in scripts written without spaces", () => {
    assert.equal(containsPhrase("東京で地震がありました", "地震"), true);
    assert.equal(containsPhrase("東京で地震がありました", "津波"), false);
    assert.equal(containsPhrase("サーバーの障害", "サーバー"), true);
    assert.equal(containsPhrase("テストステロンの研究", "テスト"), true);
    assert.equal(containsPhrase("北京发生地震", "地震"), true);
    assert.equal(containsPhrase("แผ่นดินไหวในกรุงเทพ", "กรุงเทพ"), true);
    assert.equal(containsPhrase("ရန်ကုန်မြို့တွင်", "မြို့"), true);
    assert.equal(containsPhrase("រាជធានីភ្នំពេញ", "ភ្នំពេញ"), true);
    assert.equal(containsPhrase("ที่นี่", "ท"), false);
    assert.equal(containsPhrase("ນະຄອນຫຼວງວຽງຈັນ", "ວຽງຈັນ"), true);
  });

  it("finds a Latin word that Japanese text leaves no space around", () => {
    assert.equal(containsPhrase("生成AIの規制", "AI"), true);
    assert.equal(containsPhrase("生成ＡＩの規制", "生成AI"), true);
    assert.equal(containsPhrase("OpenAIの規制", "AI"), false);
  });

  it("never matches an empty phrase", () => {
    assert.equal(containsPhrase("Anything at all", " ... "), false);
  });
});

describe("article standfirst", () => {
  it("is the feed's standfirst as given when the feed did not cut it short", () => {
    assert.equal(
      articleStandfirst({ standfirst: "The whole excerpt.", excerptTruncated: false }),
      "The whole excerpt.",
    );
  });

  it("is null when the feed gave none", () => {
    assert.equal(articleStandfirst({ standfirst: null, excerptTruncated: false }), null);
  });

  it("ends a cut-short standfirst with one ellipsis", () => {
    assert.equal(articleStandfirst({ standfirst: "The technique not", excerptTruncated: true }), "The technique not…");
  });

  it("replaces the feed's own mark with the ellipsis, never doubling it", () => {
    for (const ending of [" […]", " [...]", "...", "…", " Read more", " Continue reading »", "... Read more"]) {
      assert.equal(
        articleStandfirst({ standfirst: `The technique not${ending}`, excerptTruncated: true }),
        "The technique not…",
        ending,
      );
    }
  });

  it("keeps the writer's own words before the feed's mark", () => {
    assert.equal(
      articleStandfirst({ standfirst: "Children should read more. read more", excerptTruncated: true }),
      "Children should read more.…",
    );
  });
});

describe("truncation mark", () => {
  it("finds the marks feeds put at the end of a cut-short excerpt", () => {
    assert.equal(truncationMark.test("grow under a controlled setting. The technique not […]"), true);
    assert.equal(truncationMark.test("A whole sentence."), false);
  });

  it("finds a link to the rest after a word, a sentence or an ellipsis", () => {
    for (const excerpt of [
      "The council met on Tuesday Read more",
      "The council met on Tuesday READ MORE »",
      "The council met on Tuesday Continue Reading",
      "The council met on Tuesday. read more",
      "The council met on Tuesday … continue reading →",
      "The council met on Tuesday (read more)",
      "read more",
    ]) {
      assert.equal(truncationMark.test(excerpt), true, excerpt);
    }
  });

  it("leaves a sentence that ends in those words alone", () => {
    for (const excerpt of [
      "The council wants every child to read more.",
      "Why adults who read more, read more",
      "Most pupils say they would continue reading.",
      "Her new book is all about bread more",
    ]) {
      assert.equal(truncationMark.test(excerpt), false, excerpt);
    }
  });
});
