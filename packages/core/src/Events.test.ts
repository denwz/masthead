import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Article, Story } from "./Domain.ts";
import { joinEvents } from "./Events.ts";
import { article, hour, shuffled, start, story } from "./testing/Builders.ts";

/** Invented headlines and summaries: [event, publisher, headline, summary]. A letter is one event; "-" stands alone. */
type Labelled = readonly [event: string, publisher: string, title: string, standfirst: string];

const morning: Record<string, readonly Labelled[]> = {
  nl: [
    ["a", "een", "Brug bij Zaltdam ingestort na aanvaring", "Een vrachtschip raakte dinsdag de brug bij Zaltdam."],
    [
      "a",
      "twee",
      "Vrachtschip vaart tegen brug Zaltdam, brug ingestort",
      "Niemand raakte gewond toen het schip botste.",
    ],
    [
      "b",
      "een",
      "Kabinet wil btw op groente schrappen",
      "De minister van Financiën stuurt het voorstel naar de Kamer.",
    ],
    [
      "b",
      "drie",
      "Voorstel van kabinet: geen btw meer op groente",
      "Volgens de minister kost het voorstel 900 miljoen.",
    ],
    ["-", "twee", "Schaatsster wint goud op de 1500 meter", "In Heerenveen reed ze een persoonlijk record."],
    ["-", "drie", "Museum toont verloren gewaand schilderij", "Het doek hing jaren in een woonkamer in Breda."],
  ],
  tr: [
    [
      "a",
      "bir",
      "Karaova'da fabrikada yangın: 4 işçi yaralandı",
      "Karaova'daki tekstil fabrikasında gece yangın çıktı.",
    ],
    [
      "a",
      "iki",
      "Karaova'daki fabrika yangınında yaralanan işçiler taburcu edildi",
      "Tekstil fabrikasındaki yangının nedeni araştırılıyor.",
    ],
    ["b", "bir", "Merkez Bankası faizi sabit tuttu", "Merkez Bankası politika faizini yüzde 30 seviyesinde bıraktı."],
    ["b", "uc", "Merkez Bankası'ndan faiz kararı: Değişiklik yok", "Politika faizi yüzde 30 seviyesinde kaldı."],
    ["-", "iki", "Milli takım hazırlık maçında berabere kaldı", "Karşılaşma 1-1 sona erdi."],
    ["-", "uc", "Kapadokya'da balon turlarına rüzgâr engeli", "Uçuşlar hafta sonuna kadar yapılmayacak."],
  ],
  en: [
    [
      "a",
      "one",
      "Storm Hilda cuts power to 40,000 homes in Norwick",
      "Engineers in Norwick are working through the night.",
    ],
    [
      "a",
      "two",
      "Thousands of Norwick homes without power after Storm Hilda",
      "Schools in Norwick will stay shut on Friday.",
    ],
    ["b", "one", "Ministers back plan to reopen Eastmoor rail line", "The Eastmoor line closed to passengers in 1964."],
    [
      "b",
      "three",
      "Eastmoor railway to reopen after sixty years, ministers say",
      "Trains could run on the line from 2029.",
    ],
    ["-", "two", "Bakery named best in the country for third year", "Its owner credits a sourdough starter from 1987."],
    ["-", "three", "Chess champion, 12, beats grandmaster", "The game lasted more than five hours."],
  ],
  de: [
    [
      "a",
      "eins",
      "Zugunglück bei Altenfurt: Zwei Verletzte nach Zusammenstoß",
      "Ein Güterzug stieß bei Altenfurt mit einer Regionalbahn zusammen.",
    ],
    [
      "a",
      "zwei",
      "Regionalbahn und Güterzug stoßen bei Altenfurt zusammen",
      "Nach dem Zugunglück bleibt die Strecke gesperrt.",
    ],
    [
      "b",
      "eins",
      "Bundesrat stimmt Wohngeldreform zu",
      "Die Wohngeldreform gilt ab Juli für zwei Millionen Haushalte.",
    ],
    ["b", "drei", "Wohngeldreform kommt: Bundesrat macht Weg frei", "Ab Juli bekommen mehr Haushalte Wohngeld."],
    ["-", "zwei", "Pinguinküken im Zoo geschlüpft", "Das Jungtier wiegt knapp 90 Gramm."],
    ["-", "drei", "Orchester sucht neue Leitung", "Die Dirigentin geht nach elf Jahren."],
  ],
};

function storiesOf(language: string, labelled: readonly Labelled[], overrides: Partial<Article> = {}): Story[] {
  return labelled.map(([, publisher, title, standfirst], index) => {
    const id = `${language}-${index}`;
    return story(id, [article({ id, sourceId: `${language}-${publisher}`, title, standfirst, ...overrides })]);
  });
}

const languageOf = ({ sourceId }: Article): string => sourceId.slice(0, 2);
const idsOf = (stories: readonly Story[]): string[][] =>
  stories.map(({ articles }) => articles.map(({ id }) => id).sort()).sort((a, b) => (a.join() < b.join() ? -1 : 1));

/** Another report on the English storm. */
const storm = (id: string, overrides: Partial<Article>): Story =>
  story(id, [
    article({
      id,
      sourceId: `en-${id}`,
      title: "Norwick homes lose power as Storm Hilda arrives",
      standfirst: "Engineers are working through the night.",
      ...overrides,
    }),
  ]);

describe("joinEvents", () => {
  for (const [language, labelled] of Object.entries(morning)) {
    it(`never joins two events in ${language}`, () => {
      const eventOf = (id: string): string => (labelled[Number(id.slice(3))] as Labelled)[0];
      for (const ids of idsOf(joinEvents(storiesOf(language, labelled), languageOf, 0))) {
        const events = new Set(ids.map(eventOf));
        assert.ok(ids.length === 1 || (events.size === 1 && !events.has("-")), ids.join());
      }
    });
  }

  it("finds at least 70% of the pairs about one event", () => {
    const found = Object.entries(morning).flatMap(([language, labelled]) =>
      idsOf(joinEvents(storiesOf(language, labelled), languageOf, 0)).filter((ids) => ids.length === 2),
    );
    const pairs = 2 * Object.keys(morning).length;
    assert.ok(found.length / pairs >= 0.7, `${found.length} of ${pairs}`);
  });

  it("gives the same Stories whatever order they come in", () => {
    const stories = Object.entries(morning).flatMap(([language, labelled]) => storiesOf(language, labelled));
    const expected = joinEvents(stories, languageOf, 0);
    for (const seed of [1, 2, 3]) {
      assert.deepEqual(joinEvents(shuffled(stories, seed), languageOf, 0), expected);
    }
  });

  it("joins within one language, whatever region it is written for, and never without one", () => {
    const [first, second] = storiesOf("en", (morning.en as Labelled[]).slice(0, 2)) as [Story, Story];
    const joinedAs = (a: string | null, b: string | null): number =>
      joinEvents([first, second], ({ id }) => (id === first.key ? a : b), 0).length;
    assert.equal(joinedAs("en-GB", "EN"), 1);
    assert.equal(joinedAs("en", "de"), 2);
    assert.equal(joinedAs("en", null), 2);
    assert.equal(joinedAs(null, null), 2);
  });

  it("keeps apart what is alike but days apart", () => {
    const later = storm("later", { publishedAt: start + 48 * hour });
    assert.equal(joinEvents([storm("first", {}), later], () => "en", 0).length, 2);
  });

  it("keeps one publisher's stories apart, unless another publisher has the event too", () => {
    const own = ["a", "b"].map((id) => storm(id, { sourceId: "en-one" }));
    const templates = ["Aries", "Taurus", "Gemini"].map((sign) =>
      storm(sign, { sourceId: "en-one", title: `Daily stars for Friday, first of January: ${sign}`, standfirst: null }),
    );
    assert.equal(joinEvents([...own, ...templates], () => "en", 0).length, 5);
    const other = storm("c", { sourceId: "en-two", title: "Storm Hilda leaves Norwick homes without power" });
    assert.deepEqual(idsOf(joinEvents([...own, other], () => "en", 0)), [["a", "b", "c"]]);
  });

  describe("two events with the same kind of headline", () => {
    const pairs: Record<string, readonly (readonly [string, string])[]> = {
      nl: [
        [
          "Dode en twee gewonden bij ongeluk op A28 bij Zaltdam",
          "Dode en drie gewonden bij ongeluk op A2 bij Eikhoven",
        ],
        [
          "Grote brand in loods in Tielburg, ramen moeten dicht",
          "Grote brand in flat in Rotterveen, ramen moeten dicht",
        ],
      ],
      en: [
        ["Man arrested after fatal stabbing in Norwick centre", "Man arrested after fatal stabbing in Eastmoor centre"],
        ["Police name man killed in Halford crash", "Police name woman killed in Derwick crash"],
      ],
      de: [
        ["Zwei Tote bei Unfall mit Reisebus in Kasselt", "Ein Toter bei Unfall mit Reisebus in Neuenburg"],
        [
          "Zwei Verletzte in Kasselt nach Explosion in Wohnhaus",
          "Zwei Verletzte in Neuenburg nach Explosion in Wohnhaus",
        ],
        ["Drei Tote in Kasselt nach Brand", "Drei Tote in Neuenburg nach Brand"],
        ["Polizist in Kasselt bei Einsatz verletzt", "Polizist in Neuenburg bei Einsatz verletzt"],
        ["Schwerer Unfall bei Kasselt: zwei Tote", "Schwerer Unfall bei Neuenburg: zwei Tote"],
        ["Bombe im Allgau entschärft, Tausende evakuiert", "Bombe in Hannheim entschärft, Tausende evakuiert"],
      ],
      tr: [
        ["Karaova'da trafik kazası: 2 ölü, 3 yaralı", "Samsunlu'da trafik kazası: 1 ölü, 4 yaralı"],
        ["İzmirli’de fabrika yangını: ekipler müdahale ediyor", "Bursalı’da fabrika yangını: ekipler müdahale ediyor"],
      ],
    };
    const joinedWith = (language: string, titles: readonly string[], summaries: readonly string[] = []): number => {
      const told = titles.map((title, index) =>
        story(`t${index}`, [
          article({ id: `t${index}`, sourceId: `${language}-t${index}`, title, standfirst: summaries[index] ?? null }),
        ]),
      );
      const others = storiesOf(language, morning[language] as readonly Labelled[]);
      return joinEvents([...told, ...others], languageOf, 0).find(({ articles }) => articles[0]?.id === "t0")?.articles
        .length as number;
    };
    for (const [language, headlines] of Object.entries(pairs)) {
      it(`stay apart when they name different places (${language})`, () => {
        for (const titles of headlines) {
          assert.equal(joinedWith(language, titles), 1, titles.join(" | "));
        }
      });
    }

    it("stay apart when headlines without a place are like both", () => {
      const [one, other] = (pairs.nl as readonly (readonly [string, string])[])[1] as readonly [string, string];
      const nameless = ["Ramen moeten dicht door grote brand in loods", "Ramen moeten dicht door grote brand in flat"];
      const elsewhere = Array.from({ length: 30 }, (_, index) => `verhaal${index} onderwerp${index}`);
      const told = [one, other, ...nameless, ...elsewhere].map((title, index) =>
        story(`t${index}`, [article({ id: `t${index}`, sourceId: `nl-t${index}`, title })]),
      );
      const events = joinEvents(told, languageOf, 0).map(({ articles }) => articles.map(({ id }) => id).sort());
      assert.deepEqual(
        events.filter(({ length }) => length > 1),
        [["t0", "t2", "t3"]],
      );
    });

    it("stay apart when the place stands before a colon", () => {
      const dutch = ["Tielburg: fietser geschept door vrachtwagen", "Eikhoven: fietser geschept door vrachtwagen"];
      assert.equal(joinedWith("nl", dutch), 1);
      const german = ["Hannheim: Radfahrer stirbt unter Lastwagen", "Neuenburg: Radfahrer stirbt unter Lastwagen"];
      const summaries = ["In Hannheim ist ein Mann gestorben.", "Der Unfall geschah am Morgen in Neuenburg."];
      assert.equal(joinedWith("de", german, summaries), 1);
    });

    it("stay apart when the day also has a longer word or an event named after the place (de)", () => {
      const fires = ["Drei Tote in Kasselt nach Brand", "Drei Tote in Neuenburg nach Brand"];
      assert.equal(joinedWith("de", fires, ["Der Kasselt-Marathon fällt aus.", "Die Neuenburg-Wahl ist vorbei."]), 1);
      const summaries = [
        "In Kasselt brannte es. In Kasselt trauern viele. Der Kasselt Marathon fällt aus.",
        "Es war spät.",
      ];
      assert.equal(joinedWith("de", fires, summaries), 1);
    });

    it("join when a subject and not a place stands before the colon", () => {
      const titles = [
        "Parteispenden: Großspenden an Verbände gehen zurück",
        "Parteifinanzen: Großspenden an Verbände gehen stark zurück",
      ];
      assert.equal(joinedWith("de", titles), 2);
    });

    it("join when they name the same place, or one of them names none", () => {
      const [fire] = (pairs.nl as readonly (readonly [string, string])[])[1] as readonly [string, string];
      assert.equal(joinedWith("nl", [fire, "Brand in loods Tielburg: ramen moeten dicht door grote brand"]), 2);
      assert.equal(joinedWith("nl", [fire, "Ramen moeten dicht door grote brand in loods"]), 2);
    });

    it("join when they name the same place beside different nouns (de)", () => {
      const crash = [
        "Zwei Tote bei Unfall mit Reisebus in Kasselt",
        "Zwei Tote nach Kollision mit Reisebus in Kasselt",
      ];
      assert.equal(joinedWith("de", crash), 2);
      const order = [
        "Zwei Tote in Kasselt nach Unfall mit Reisebus",
        "Zwei Tote bei Kollision mit Reisebus in Kasselt",
      ];
      assert.equal(joinedWith("de", order), 2);
      const fire = [
        "Brand in Wohnhaus in Kasselt aus, Mieter gerettet",
        "Brand in Hochhaus in Kasselt aus, Mieter gerettet",
      ];
      const summaries = ["In einem Wohnhaus hat es gebrannt.", "Das Hochhaus ist nicht mehr bewohnbar."];
      assert.equal(joinedWith("de", fire, summaries), 2);
    });

    it("join when they name the same short place with an ending (tr)", () => {
      const crash = ["Konya'da trafik kazası: 2 ölü, 3 yaralı", "Trafik kazası Konya’yı yasa boğdu: 2 ölü, 3 yaralı"];
      assert.equal(joinedWith("tr", crash), 2);
      const fire = ["İzmir'de fabrika yangını: ekipler geldi", "Fabrika yangını İzmir'i sardı: ekipler geldi"];
      assert.equal(joinedWith("tr", fire), 2);
    });

    it("join when the only name they share is a short one", () => {
      const titles = ["Zware storm in UK: vluchten vallen uit", "Vluchten vallen uit door zware storm in UK"];
      assert.equal(joinedWith("nl", titles), 2);
    });

    it("tell nothing by their capitals when every word has one", () => {
      const titles = [
        "Wildfire Forces Thousands To Evacuate Overnight",
        "Overnight Wildfire Forces Hundreds To Evacuate",
      ];
      assert.equal(joinedWith("en", titles), 2);
    });
  });

  it("doesn't chain two events through a story about both", () => {
    const pair = (id: string, title: string): Story => story(id, [article({ id, sourceId: `en-${id}`, title })]);
    const stories = [
      pair("a", "Norwick harbour ferry sinks: captain Ellery arrested"),
      pair("b", "Captain Ellery arrested after Norwick harbour ferry sinks"),
      pair("c", "Norwick harbour ferry captain; Eastmoor railway bridge reopens Monday"),
      pair("d", "Eastmoor railway bridge reopens Monday after repairs"),
      pair("e", "Railway bridge at Eastmoor reopens Monday, repairs finished"),
    ];
    const joined = idsOf(joinEvents(stories, () => "en", 0));
    assert.ok(!joined.some((ids) => ids.includes("a") && ids.includes("d")), joined.join(" | "));
  });

  it("tells an event with its new stories only, and with its old ones when there are no new", () => {
    const old = storm("old", { firstSeenAt: start - 24 * hour });
    const older = storm("older", { firstSeenAt: start - 25 * hour });
    const fresh = storm("fresh", { firstSeenAt: start });
    assert.deepEqual(
      joinEvents([old, older, fresh], () => "en", start - hour),
      [{ ...fresh, event: [older, old, fresh].flatMap((entry) => entry.articles) }],
    );
    const [quiet] = joinEvents([old, older], () => "en", start - hour) as [Story];
    assert.equal(quiet.key, "older");
    assert.equal(quiet.articles.length, 2);
  });

  it("drops yesterday's articles from a Story our server joined", () => {
    const [old] = (storm("old", { firstSeenAt: start - 24 * hour }) as Story).articles as [Article];
    const [fresh] = (storm("fresh", {}) as Story).articles as [Article];
    assert.deepEqual(
      joinEvents([story("old", [old, fresh])], () => "en", start - hour),
      [{ ...story("fresh", [fresh]), event: [old, fresh] }],
    );
  });

  it("doesn't tell a printed event again until there is something new, whichever publisher printed it", () => {
    const [printed] = storm("printed", { firstSeenAt: start - 24 * hour }).articles as [Article];
    const old = storm("old", { firstSeenAt: start - 24 * hour });
    const copy = storm("copy", {});
    const fresh = storm("fresh", {
      standfirst:
        "Storm Hilda cut the power of Norwick homes; engineers found a broken line under the old harbour bridge.",
    });
    const told = (stories: Story[], language: string | null = "en"): Story[] =>
      joinEvents(stories, () => language, start - hour, [printed]);
    assert.deepEqual(told([old]), []);
    assert.deepEqual(told([story("printed", [printed]), old]), []);
    assert.deepEqual(told([old, copy]), []);
    const [again] = told([old, fresh]) as [Story];
    assert.deepEqual(again.articles, fresh.articles);
    assert.equal(again.event?.length, 3);
    assert.deepEqual(told([fresh], null), [fresh]);
  });
});
