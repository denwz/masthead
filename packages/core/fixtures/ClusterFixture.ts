import type { Article } from "../src/Domain.ts";

/**
 * Made-up articles labelled by the event they report, for clustering quality (spec 003, item 12).
 * Places, companies and people are invented. Each event is reported by different sources in their
 * own words. Traps: events that share a place, a company or an institution but are not the same news.
 */
export type LabelledArticle = { event: string; article: Article };

const base = Date.UTC(2027, 2, 1, 6, 0);
const hour = 60 * 60 * 1000;
let sequence = 0;

function reported(event: string, sourceId: string, hours: number, title: string, standfirst: string): LabelledArticle {
  sequence += 1;
  const id = `a${String(sequence).padStart(3, "0")}`;
  return {
    event,
    article: {
      id,
      sourceId,
      canonicalUrl: `https://${sourceId}.example/${id}`,
      title,
      standfirst,
      excerptTruncated: false,
      byline: null,
      imageUrl: null,
      imageWidth: null,
      publishedAt: base + hours * hour,
      firstSeenAt: base + hours * hour + 10 * 60 * 1000,
    },
  };
}

export const clusterFixture: LabelledArticle[] = [
  reported(
    "harbour-reopens",
    "coastal-times",
    0,
    "Kelmouth harbour reopens eight weeks after October storm",
    "Fishing boats returned to the inner harbour on Sunday after repairs to the breached sea wall were finished.",
  ),
  reported(
    "harbour-reopens",
    "western-post",
    2,
    "Boats back in Kelmouth harbour as sea wall repairs finish",
    "The inner harbour reopened to fishing boats on Sunday, eight weeks after a storm breached the sea wall.",
  ),
  reported(
    "harbour-reopens",
    "daily-ledger",
    5,
    "Kelmouth fishing fleet returns to repaired harbour",
    "Repairs to the sea wall damaged in the October storm are complete and boats are back in the inner harbour.",
  ),
  reported(
    "harbour-reopens",
    "county-herald",
    9,
    "Sea wall repaired, Kelmouth harbour open again to fishing boats",
    "Eight weeks after the storm, the harbour's fishing boats have returned following repairs to the sea wall.",
  ),

  reported(
    "harbour-festival",
    "county-herald",
    3,
    "Kelmouth harbour festival returns in June with tall ships",
    "Organisers say four tall ships and a seafood market will come to the harbour for the three-day festival.",
  ),
  reported(
    "harbour-festival",
    "coastal-times",
    6,
    "Tall ships to visit Kelmouth for June harbour festival",
    "The three-day festival will bring four tall ships, live music and a seafood market to the harbourside.",
  ),
  reported(
    "harbour-festival",
    "western-post",
    11,
    "Harbour festival dates announced, with four tall ships",
    "Kelmouth's summer festival runs for three days in June, with tall ships moored in the harbour and a seafood market.",
  ),

  reported(
    "airline-strike",
    "daily-ledger",
    1,
    "Northwind Airways cancels 300 flights as cabin crew strike",
    "Cabin crew walked out on Monday in a dispute over pay, grounding about 300 flights and stranding passengers.",
  ),
  reported(
    "airline-strike",
    "business-wire-review",
    3,
    "Cabin crew strike grounds hundreds of Northwind flights",
    "About 300 Northwind Airways flights were cancelled on Monday as cabin crew went on strike over pay.",
  ),
  reported(
    "airline-strike",
    "western-post",
    4,
    "Northwind passengers stranded as crew strike over pay",
    "The airline cancelled around 300 flights on Monday after cabin crew began a strike in a long-running pay dispute.",
  ),
  reported(
    "airline-strike",
    "capital-observer",
    8,
    "Pay dispute: Northwind cabin crew strike cancels flights",
    "Northwind Airways cancelled about 300 flights on Monday as its cabin crew went on strike over pay.",
  ),

  reported(
    "airline-profit",
    "business-wire-review",
    20,
    "Northwind Airways reports record annual profit",
    "Strong summer demand and lower fuel costs lifted the airline's annual profit to a record, it said on Thursday.",
  ),
  reported(
    "airline-profit",
    "capital-observer",
    22,
    "Record year for Northwind as fuel costs fall",
    "Northwind Airways said annual profit reached a record after strong summer demand and cheaper fuel.",
  ),
  reported(
    "airline-profit",
    "daily-ledger",
    25,
    "Northwind profit hits record on summer demand",
    "The airline's annual profit rose to a record, helped by strong summer travel and lower fuel costs.",
  ),

  reported(
    "varnia-rates-rise",
    "capital-observer",
    2,
    "Bank of Varnia raises interest rates to 4.5%",
    "The central bank lifted its main interest rate by a quarter point to 4.5% to slow inflation.",
  ),
  reported(
    "varnia-rates-rise",
    "business-wire-review",
    3,
    "Varnia central bank lifts rates by a quarter point",
    "The Bank of Varnia raised its main interest rate to 4.5% on Wednesday, saying inflation is still too high.",
  ),
  reported(
    "varnia-rates-rise",
    "daily-ledger",
    6,
    "Interest rates rise to 4.5% in Varnia as inflation lingers",
    "The Bank of Varnia raised rates by a quarter point to 4.5%, its third rise this year, to slow inflation.",
  ),
  reported(
    "varnia-rates-rise",
    "western-post",
    10,
    "Varnia's interest rate rise: what it means for mortgages",
    "The Bank of Varnia raised its main interest rate by a quarter point to 4.5% to bring down inflation.",
  ),

  reported(
    "ostria-rates-hold",
    "business-wire-review",
    4,
    "Bank of Ostria holds interest rates at 3%",
    "The central bank kept its main interest rate at 3% on Wednesday, saying inflation is close to its target.",
  ),
  reported(
    "ostria-rates-hold",
    "capital-observer",
    7,
    "Ostria leaves interest rates unchanged at 3%",
    "The Bank of Ostria held its main interest rate at 3%, with inflation near target.",
  ),
  reported(
    "ostria-rates-hold",
    "daily-ledger",
    12,
    "No change from Ostria's central bank as inflation nears target",
    "The Bank of Ostria kept interest rates at 3% for a fourth meeting.",
  ),

  reported(
    "varnia-earthquake",
    "world-desk-daily",
    5,
    "Magnitude 6.1 earthquake strikes northern Varnia",
    "The earthquake shook the mountain town of Drest early on Tuesday, damaging buildings and cutting power.",
  ),
  reported(
    "varnia-earthquake",
    "capital-observer",
    6,
    "Earthquake damages buildings in Drest, northern Varnia",
    "A magnitude 6.1 earthquake struck near Drest on Tuesday morning, cutting power and damaging buildings.",
  ),
  reported(
    "varnia-earthquake",
    "western-post",
    9,
    "Drest earthquake: power cut and buildings damaged",
    "A magnitude 6.1 earthquake hit northern Varnia early on Tuesday, damaging buildings in the town of Drest.",
  ),

  reported(
    "varnia-floods",
    "world-desk-daily",
    14,
    "Floods force hundreds from homes in northern Varnia",
    "Heavy rain has swollen the river Ost, flooding villages and forcing hundreds of people to leave their homes.",
  ),
  reported(
    "varnia-floods",
    "capital-observer",
    16,
    "River Ost bursts its banks after days of heavy rain",
    "Hundreds of people in northern Varnia have left their homes as floods spread through villages along the river.",
  ),
  reported(
    "varnia-floods",
    "western-post",
    19,
    "Northern Varnia floods: hundreds evacuated as river rises",
    "Villages along the river Ost are under water after heavy rain, and hundreds of people have left their homes.",
  ),

  reported(
    "telmar-frog",
    "science-notes",
    7,
    "New frog species found in Telmar rainforest",
    "Researchers say the tiny orange frog, found on a single mountain in the Telmar rainforest, is new to science.",
  ),
  reported(
    "telmar-frog",
    "world-desk-daily",
    13,
    "Tiny orange frog in Telmar rainforest is a new species",
    "The frog, which lives on one mountain in the Telmar rainforest, has been described as a species new to science.",
  ),
  reported(
    "telmar-frog",
    "daily-ledger",
    30,
    "Scientists name new orange frog species from Telmar",
    "Found on a single mountain in the Telmar rainforest, the tiny frog is a species new to science, researchers say.",
  ),

  reported(
    "brennholt-tram",
    "county-herald",
    8,
    "Brennholt council approves tram extension to the airport",
    "Councillors voted to extend the tram line by six kilometres to the airport, with work to start next year.",
  ),
  reported(
    "brennholt-tram",
    "western-post",
    12,
    "Tram line to reach Brennholt airport after council vote",
    "The six-kilometre tram extension to the airport was approved by the council, and building starts next year.",
  ),
  reported(
    "brennholt-tram",
    "capital-observer",
    18,
    "Brennholt to extend tram line to airport",
    "The council approved a six-kilometre extension of the tram line to the airport, with work starting next year.",
  ),

  reported(
    "library-hours",
    "county-herald",
    10,
    "Kelmouth library extends opening hours",
    "The town's library will open until eight in the evening on weekdays from next month.",
  ),
  reported(
    "bridge-closure",
    "western-post",
    15,
    "Old bridge in Brennholt closed for safety checks",
    "Engineers will inspect the nineteenth-century bridge after cracks were found in its stonework.",
  ),
  reported(
    "chess-final",
    "world-desk-daily",
    21,
    "Ostrian teenager wins world junior chess title",
    "The sixteen-year-old won the final game in forty moves to take the world junior championship.",
  ),
];
