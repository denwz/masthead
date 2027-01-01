import type { Crossword } from "@slowpaper/core";

/** The Saturday of the first crossword. The others follow a week apart. */
export const firstCrosswordDate = "2027-01-02";

/**
 * The stock of crosswords in English, in the order they are printed (docs/specs/023-the-back-page.md). The grids come
 * from a script and a word list without rude and grim words. The clues are written by Claude, an AI, and the app says so.
 */
export const crosswords: Crossword[] = [
  {
    rows: ["#PAY#", "RAPID", "UPPER", "BELLY", "#RED#"],
    clues: {
      PAY: "Settle the bill",
      RAPID: "Very fast",
      UPPER: "Higher of the two",
      BELLY: "It rumbles when you skip breakfast",
      RED: "Colour of a London bus",
      PAPER: "You’re reading one",
      APPLE: "It’s said to keep the doctor away",
      YIELD: "Give way",
      RUB: "Polish with a cloth",
      DRY: "Not wet, or not sweet, as a wine",
    },
  },
  {
    rows: ["#CRAB", "CLOSE", "HOUSE", "ENTER", "FEET#"],
    clues: {
      CRAB: "It walks sideways along the beach",
      CLOSE: "Shut",
      HOUSE: "Home with its own front door",
      ENTER: "Go in",
      FEET: "They end in toes",
      CLONE: "Exact copy",
      ROUTE: "Way from here to there",
      ASSET: "Something worth having",
      BEER: "It’s brewed, and served with a head",
      CHEF: "Boss of the kitchen",
    },
  },
  {
    rows: ["ACE##", "CLAP#", "TIGER", "#PLEA", "##ELM"],
    clues: {
      ACE: "Highest card, or a serve nobody touches",
      CLAP: "Applaud",
      TIGER: "Biggest of the cats, in stripes",
      PLEA: "Urgent request",
      ELM: "Tree that a disease has made rare in Europe",
      ACT: "Part of a play",
      CLIP: "It holds papers together",
      EAGLE: "Bird with a famous eye",
      PEEL: "What you take off an orange",
      RAM: "Male sheep",
    },
  },
  {
    rows: ["BASS#", "OTHER", "STOVE", "SIREN", "#CENT"],
    clues: {
      BASS: "Lowest voice in the choir",
      OTHER: "Not this one",
      STOVE: "The kettle stands on it",
      SIREN: "An ambulance has one",
      CENT: "A hundredth of a euro",
      BOSS: "The one in charge",
      ATTIC: "Room under the roof",
      SHORE: "Where the sea stops",
      SEVEN: "Days in a week",
      RENT: "It goes to the landlord every month",
    },
  },
  {
    rows: ["##TWO", "#HAIR", "TENSE", "URGE#", "TOO##"],
    clues: {
      TWO: "A pair",
      HAIR: "A barber cuts it",
      TENSE: "Past, present or future",
      URGE: "Sudden strong wish",
      TOO: "Also",
      TANGO: "Dance from Buenos Aires",
      WISE: "Rich in good judgement",
      ORE: "Rock with metal in it",
      HERO: "The one who saves the day",
      TUT: "A sound of disapproval, often said twice",
    },
  },
  {
    rows: ["##INN", "#FREE", "BOOST", "AUNT#", "TRY##"],
    clues: {
      INN: "Room, meal and beer for a traveller",
      FREE: "At no cost",
      BOOST: "Give a lift to",
      AUNT: "Your cousin’s mother, perhaps",
      TRY: "Have a go",
      IRONY: "Saying “lovely weather” in a storm",
      NEST: "Home made of twigs",
      NET: "It hangs in the middle of a tennis court",
      FOUR: "Seasons in a year",
      BAT: "It sleeps upside down",
    },
  },
  {
    rows: ["##NAP", "#MORE", "RAVEN", "IDEA#", "GEL##"],
    clues: {
      NAP: "Short sleep",
      MORE: "What Oliver Twist asked for",
      RAVEN: "Black bird that lives at the Tower of London",
      IDEA: "A light bulb over a head means one",
      GEL: "It holds a hairdo in place",
      NOVEL: "Long story in a book",
      AREA: "Length times width",
      PEN: "It’s mightier than the sword",
      MADE: "Built",
      RIG: "It drills for oil at sea",
    },
  },
  {
    rows: ["OWL##", "FOOL#", "FOCUS", "#DARE", "##LET"],
    clues: {
      OWL: "It hunts at night and turns its head almost all the way",
      FOOL: "April has one on the first day",
      FOCUS: "Make the picture sharp",
      DARE: "Be brave enough",
      LET: "Tennis serve that touches the net and is played again",
      OFF: "Not on",
      WOOD: "It comes from trees",
      LOCAL: "From around here",
      LURE: "Tempt",
      SET: "Group of things that belong together",
    },
  },
];
