import type { PaletteTone, TypeRoleName } from "@slowpaper/ui";

export type SpecimenSample = {
  role: TypeRoleName;
  name: string;
  text: string;
  tone?: PaletteTone;
};

/** One sample per type role, in the voice of a real edition. Papers, places and people are fictional. */
export const specimenSamples: SpecimenSample[] = [
  { role: "masthead", name: "Masthead", text: "The Morning Ledger" },
  { role: "mastheadSmall", name: "Masthead, small", text: "The Morning Brief" },
  { role: "dateline", name: "Dateline", text: "Sunday 6 December 2026", tone: "muted" },
  { role: "mastheadPlain", name: "Masthead, plain", text: "Işığın Şehri" },
  { role: "mastheadPlainSmall", name: "Masthead, plain and small", text: "Sabah Çayı" },
  { role: "sectionName", name: "Section name", text: "Technology" },
  { role: "sectionTitle", name: "Section title", text: "World & Nation", tone: "accent" },
  { role: "sectionLabel", name: "Section label", text: "Transport", tone: "accent" },
  {
    role: "headlineLead",
    name: "Lead headline",
    text: "Coastal towns agree shared plan to hold back rising tides",
  },
  { role: "headlineSection", name: "Section's main headline", text: "Two cities test night trains without a driver" },
  {
    role: "headline",
    name: "Headline",
    text: "First trains in four years run on the reopened Halden line",
  },
  { role: "headlineColumn", name: "Column headline", text: "Night buses return to the Kellam valley" },
  { role: "headlineBrief", name: "Brief headline", text: "Library keeps its winter evening hours" },
  {
    role: "standfirst",
    name: "Standfirst",
    text: "After two winters of flooding, eleven councils along the Varne estuary will pool money for a single sea defence.",
  },
  {
    role: "summary",
    name: "Summary",
    text: "Commuters who spent the closure on replacement buses filled the first service, which left a little late.",
  },
  {
    role: "openingLine",
    name: "Opening line",
    text: "Good morning. Eighteen stories today, about four minutes to look through.",
  },
  {
    role: "summaryColumn",
    name: "Column summary",
    text: "Three routes cut in the spring are back from Friday.",
  },
  {
    role: "body",
    name: "Body",
    text: "The first scheduled train in four years left Halden Central a little late and very full. Most passengers were commuters who had spent the closure on replacement buses; a few had come simply to ride it, fifty-one years after the line first opened.",
  },
  { role: "bodyEmphasis", name: "Body, emphasis", text: "The plan is called One Shore." },
  { role: "bodyStrong", name: "Body, strong", text: "Costs are shared by the length of coast." },
  { role: "storyCredit", name: "Story credit", text: "First published by The Harbour Courier" },
  { role: "byline", name: "Byline", text: "By Maren Holt, The Harbour Courier", tone: "muted" },
  {
    role: "caption",
    name: "Caption",
    text: "Sandbags along the harbour wall at Kesterby last February.",
    tone: "muted",
  },
  { role: "squareLetter", name: "Letter in a square", text: "Q" },
  { role: "squareNumber", name: "Number in a square", text: "12", tone: "muted" },
  { role: "credit", name: "Credit", text: "Photograph: Ida Pell", tone: "muted" },
];
