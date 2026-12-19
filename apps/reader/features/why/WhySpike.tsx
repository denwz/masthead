/**
 * Spike only (spec 008 design round): three directions for "Why is this here?", chosen with ?d=A|B|C on the story
 * route, and the Paper's rules page they share. The bundle does not carry the Paper's rules yet (spec 008, item 5),
 * so this reads the Starter Paper definitions and a copy of the catalogue's names. Never merged. The build starts
 * from the design that is signed off.
 */
import { type EditionBundle, type EditionItem, findStarterPaper, type Reason } from "@masthead/core";
import { pressedOpacity, Rule, singleColumnFontScale, space, touchTarget, Type } from "@masthead/ui";
import { router } from "expo-router";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { published } from "../article/ArticleWords";

export type Direction = "A" | "B" | "C";

export function directionOf(value: string | undefined): Direction {
  return value === "B" || value === "C" ? value : "A";
}

/** The catalogue's names, copied for the spike: the bundle names only the sources with a story printed. */
const catalogueNames: Record<string, string> = {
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
};

/** One line of the explanation, with the short name the ledger gives it. */
export type WhyLine = { label: string; text: string };

export const closingLine =
  "Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares.";

function ordinal(rank: number): string {
  const tens = rank % 100;
  if (tens >= 11 && tens <= 13) {
    return `${rank}th`;
  }
  return `${rank}${["th", "st", "nd", "rd"][rank % 10] ?? "th"}`;
}

function nameOf(bundle: EditionBundle, sourceId: string): string {
  return bundle.sources[sourceId] ?? catalogueNames[sourceId] ?? sourceId;
}

function sectionName(bundle: EditionBundle, sectionId: string): string {
  return bundle.paper.sections.find((section) => section.id === sectionId)?.name ?? sectionId;
}

function reasonOf<K extends Reason["kind"]>(item: EditionItem, kind: K): Extract<Reason, { kind: K }> | undefined {
  return item.reasons.find((reason): reason is Extract<Reason, { kind: K }> => reason.kind === kind);
}

/** The explanation in the order of spec 008, item 2. */
export function explain(bundle: EditionBundle, item: EditionItem, sameTiers = true): WhyLine[] {
  const lines: WhyLine[] = [];
  const paper = bundle.paper.name;
  const shownSource = nameOf(bundle, item.article.sourceId);
  const section = reasonOf(item, "section");
  if (section !== undefined) {
    const name = sectionName(bundle, section.sectionId);
    lines.push({
      label: "Section",
      text:
        section.via === "source"
          ? `In ${name}, because ${paper}’s ${name} section takes stories from ${nameOf(bundle, section.sourceId)}.`
          : `In ${name}, because it mentions “${section.keyword}”, a word ${name} looks for.`,
    });
  }
  const front = reasonOf(item, "front_page");
  if (front !== undefined) {
    lines.push({
      label: "Place",
      text: `On the front page, ${ordinal(front.rank)} of ${bundle.edition.frontPage.length}. The front page takes the paper’s highest-scoring stories, at most 2 from one section and 1 from one source.`,
    });
  } else {
    const home = bundle.edition.sections.find((candidate) => candidate.items.includes(item));
    if (home !== undefined) {
      lines.push({
        label: "Place",
        text: `${ordinal(home.items.indexOf(item) + 1)} of ${home.items.length} in ${sectionName(bundle, home.sectionId)}.`,
      });
    }
  }
  const coverage = reasonOf(item, "coverage");
  if (coverage !== undefined) {
    lines.push({
      label: "Reported by",
      text:
        coverage.sources === 1
          ? `Only ${shownSource} reported it.`
          : `${coverage.sources} of the paper’s sources reported it.`,
    });
  }
  const recency = reasonOf(item, "recency");
  if (recency !== undefined) {
    lines.push({
      label: "Published",
      text: `${published(recency.newestPublishedAt, { date: bundle.date, timezone: bundle.paper.timezone })}. Newer stories count for more: a story’s weight halves every 12 hours.`,
    });
  }
  const trust = reasonOf(item, "trust");
  if (sameTiers || trust === undefined || trust.tier === "normal") {
    lines.push({ label: "Trust", text: `Every source in ${paper} counts the same.` });
  } else {
    lines.push({
      label: "Trust",
      text: `You count ${nameOf(bundle, trust.sourceId)} as ${trust.tier}, so its stories count for ${trust.tier === "trusted" ? "more" : "less"}.`,
    });
  }
  const cap = reasonOf(item, "source_cap");
  if (cap !== undefined) {
    lines.push({
      label: "Source",
      text: `This is ${shownSource}’s report, because ${nameOf(bundle, cap.sourceId)} already has 2 stories in this section.`,
    });
  }
  return lines;
}

export function TextLink({ label, onPress }: { label: string; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={space.s}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Type role="sectionLabel" tone="accent">
        {label}
      </Type>
    </Pressable>
  );
}

function rulesLabel(bundle: EditionBundle): string {
  return `See ${bundle.paper.name}’s rules`;
}

function openRules(bundle: EditionBundle): void {
  router.push({ pathname: "/rules", params: { paper: bundle.paper.id } });
}

/** The link under the Article view's action, in every direction. */
export function WhyLink({ onPress }: { onPress: () => void }): React.JSX.Element {
  return (
    <View style={styles.whyLink}>
      <TextLink label="Why is this here?" onPress={onPress} />
    </View>
  );
}

/** Direction A, the editor's note: unfolds in place at the foot of the story. */
export function WhyNote({ bundle, item }: { bundle: EditionBundle; item: EditionItem }): React.JSX.Element {
  return (
    <View style={styles.note}>
      <Rule />
      <Type role="sectionLabel" tone="muted" accessibilityRole="header" style={styles.noteHeading}>
        Why is this here?
      </Type>
      <View style={styles.noteLines}>
        {explain(bundle, item).map((line) => (
          <Type key={line.label} role="summary">
            {line.text}
          </Type>
        ))}
      </View>
      <Type role="summary" tone="muted" style={styles.closing}>
        {closingLine}
      </Type>
      <TextLink label={rulesLabel(bundle)} onPress={() => openRules(bundle)} />
    </View>
  );
}

/**
 * A sample for the design round only: the same story with the reasons a reader's own Paper could give it in M2
 * (a keyword, a trusted source, three sources, a source cap). No Starter Paper gives these today.
 */
export function sampleOf(item: EditionItem): EditionItem {
  const recency = reasonOf(item, "recency");
  const front = reasonOf(item, "front_page");
  return {
    ...item,
    reasons: [
      { kind: "section", sectionId: "technology", via: "keyword", keyword: "pinhole camera" },
      { kind: "trust", sourceId: item.article.sourceId, tier: "trusted" },
      { kind: "coverage", sources: 3 },
      ...(recency === undefined ? [] : [recency]),
      { kind: "source_cap", sourceId: "eso" },
      ...(front === undefined ? [] : [front]),
    ],
  };
}

/** Direction B, the ledger: a sheet over the story, one ruled row per reason; rows stack at the largest text. */
export function WhyLedger({
  bundle,
  item,
  sameTiers = true,
}: {
  bundle: EditionBundle;
  item: EditionItem;
  sameTiers?: boolean;
}): React.JSX.Element {
  const stacked = useWindowDimensions().fontScale >= singleColumnFontScale;
  return (
    <View style={styles.sheet}>
      <Type role="sectionTitle" accessibilityRole="header">
        Why is this here?
      </Type>
      <Type role="headlineBrief" tone="muted" style={styles.subject} numberOfLines={2}>
        {item.article.title}
      </Type>
      <Rule weight="heavy" tone="ink" />
      {explain(bundle, item, sameTiers).map((line) => (
        <View key={line.label}>
          <View style={stacked ? styles.stackedRow : styles.row}>
            <Type role="byline" tone="muted" style={stacked ? undefined : styles.rowLabel}>
              {line.label}
            </Type>
            <Type role="summary" style={stacked ? undefined : styles.rowText}>
              {line.text}
            </Type>
          </View>
          <Rule />
        </View>
      ))}
      <Type role="summary" tone="muted" style={styles.closing}>
        {closingLine}
      </Type>
      <TextLink label={rulesLabel(bundle)} onPress={() => openRules(bundle)} />
    </View>
  );
}

/** Direction C, the editor's column: a page that answers in prose. */
export function WhyColumn({ bundle, item }: { bundle: EditionBundle; item: EditionItem }): React.JSX.Element {
  return (
    <View style={styles.column}>
      <TextLink label="Back to the story" onPress={() => router.back()} />
      <Type role="sectionLabel" tone="muted" style={styles.columnKicker}>
        Why is this here?
      </Type>
      <Type role="headline" accessibilityRole="header" style={styles.subject}>
        {item.article.title}
      </Type>
      <Rule weight="heavy" tone="ink" />
      <Type role="standfirst" style={styles.prose}>
        {explain(bundle, item)
          .map((line) => line.text)
          .join(" ")}
      </Type>
      <Type role="body" tone="muted" style={styles.closing}>
        {closingLine}
      </Type>
      <TextLink label={rulesLabel(bundle)} onPress={() => openRules(bundle)} />
    </View>
  );
}

/** The Paper's rules, shared by every direction: each Section with its budget and sources, then the shared rules. */
export function PaperRules({ paperId }: { paperId: string }): React.JSX.Element | null {
  const paper = findStarterPaper(paperId);
  if (paper === null) {
    return null;
  }
  return (
    <View style={styles.column}>
      <Type role="sectionTitle" accessibilityRole="header" style={styles.rulesTitle}>
        {`${paper.name}’s rules`}
      </Type>
      <Type role="summary" tone="muted">
        {`As this paper was printed. ${paper.description}`}
      </Type>
      {paper.sections.map((section) => (
        <View key={section.id} style={styles.rulesSection}>
          <Rule weight="heavy" tone="ink" />
          <View style={styles.rulesHead}>
            <Type role="headline">{section.name}</Type>
            <Type role="dateline" tone="muted">{`Up to ${section.budget} stories`}</Type>
          </View>
          <Type role="summary">{section.sourceIds.map((id) => catalogueNames[id] ?? id).join(", ")}</Type>
        </View>
      ))}
      <View style={styles.rulesSection}>
        <Rule weight="heavy" tone="ink" />
        <Type role="headline" style={styles.rulesHead}>
          Every section
        </Type>
        <View style={styles.noteLines}>
          <Type role="summary">At most 2 stories from one source in a section.</Type>
          <Type role="summary">
            The front page takes the 5 highest-scoring stories, at most 2 from one section and 1 from one source.
          </Type>
          <Type role="summary">
            A story counts for more the more of the paper’s sources report it, and the newer it is: its weight halves
            every 12 hours.
          </Type>
          <Type role="summary">{`Every source in ${paper.name} counts the same.`}</Type>
        </View>
      </View>
      <Rule />
      <Type role="summary" tone="muted" style={styles.closing}>
        {closingLine}
      </Type>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: pressedOpacity },
  link: { minHeight: touchTarget, justifyContent: "center", alignSelf: "flex-start" },
  whyLink: { paddingHorizontal: space.l, alignItems: "center", marginTop: space.s },
  note: { paddingHorizontal: space.l, marginTop: space.xl, gap: space.m },
  noteHeading: { marginTop: space.s },
  noteLines: { gap: space.m },
  closing: { marginTop: space.l },
  sheet: { paddingHorizontal: space.l, paddingTop: space.xl, paddingBottom: space.xxl },
  subject: { marginTop: space.s, marginBottom: space.l },
  row: { flexDirection: "row", gap: space.m, paddingVertical: space.m },
  stackedRow: { gap: space.xs, paddingVertical: space.m },
  rowLabel: { width: 84, paddingTop: 2 },
  rowText: { flex: 1 },
  column: { paddingHorizontal: space.l, paddingBottom: space.xxl },
  columnKicker: { marginTop: space.l },
  prose: { marginTop: space.l },
  rulesTitle: { marginTop: space.s, marginBottom: space.s },
  rulesSection: { marginTop: space.xl, gap: space.s },
  rulesHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: space.s },
});
