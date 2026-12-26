/**
 * The names of the sources we offer, by id, as they stand under a story. The app carries them so that it can name every
 * source of a paper before a printed paper or the story pool does, without asking the network. A test beside the
 * catalogue (services/ingest/seed) keeps the two the same.
 */
export const sourceNames: Readonly<Record<string, string>> = {
  "govuk-news": "HM Government (GOV.UK)",
  "commons-library": "UK Parliament (House of Commons Library)",
  "lords-library": "UK Parliament (House of Lords Library)",
  "conversation-uk": "The Conversation (UK edition)",
  "conversation-us": "The Conversation (US edition)",
  nasa: "NASA",
  nist: "NIST",
  nsf: "U.S. National Science Foundation",
  eff: "Electronic Frontier Foundation",
  "wikimedia-diff": "Wikimedia Foundation (Diff blog)",
  futurity: "Futurity",
  eso: "European Southern Observatory",
  noirlab: "NSF NOIRLab",
  "conversation-tech": "The Conversation (UK, Science + Technology)",
  "post-parliament": "UK Parliament (POST)",
  ncsc: "National Cyber Security Centre (HM Government)",
  "the-conversation": "The Conversation (Global edition)",
  "global-voices": "Global Voices",
  "govuk-fcdo": "HM Government (FCDO)",
  "council-eu": "Council of the European Union",
  mongabay: "Mongabay",
  "conversation-sport": "The Conversation (Global, sport topic)",
  "conversation-sports-us": "The Conversation (US, sports topic)",
  "global-voices-sport": "Global Voices (sport topic)",
  "govuk-dcms": "HM Government (DCMS)",
  "conversation-arts": "The Conversation (UK, Arts + Culture)",
  "global-voices-arts": "Global Voices (arts and culture topic)",
  "loc-blog": "Library of Congress (main blog)",
  "loc-folklife": "Library of Congress (Folklife Today)",
  "public-domain-review": "The Public Domain Review",
  "wellcome-stories": "Wellcome Collection (Stories)",
  "nara-todays-document": "U.S. National Archives (Today's Document)",
};
