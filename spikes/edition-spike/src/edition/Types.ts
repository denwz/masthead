export type SectionId = "world" | "technology" | "culture";

export type Section = {
  id: SectionId;
  title: string;
  page: number;
};

export type StoryImage = {
  seed: string;
  caption: string;
  credit: string;
};

export type Story = {
  id: string;
  sectionId: SectionId;
  headline: string;
  standfirst: string;
  byline: string;
  source: string;
  minutes: number;
  image?: StoryImage;
  body?: string[];
};

export type Edition = {
  paperName: string;
  dateLine: string;
  issue: string;
  nextEdition: string;
  frontPage: { leadId: string; secondaryIds: string[] };
  sections: Section[];
  stories: Story[];
};
