/**
 * Spike only (spec 009 design round): three directions for the paper editor, chosen with
 * masthead://edit-spike?d=A|B|C&s=1|2|3. Static: the screens show the fixture Paper after a few edits.
 */
import { Rule, space, touchTarget, Type, usePalette } from "@masthead/ui";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Trust = "trusted" | "normal" | "occasional";
type SpikeSource = { name: string; trust: Trust };
type SpikeSection = { name: string; budget: number; sources: SpikeSource[]; words: string[] };

const paperName = "The Morning Brief, yours";
const sections: SpikeSection[] = [
  {
    name: "News",
    budget: 6,
    sources: [
      { name: "The Harbour Courier", trust: "normal" },
      { name: "Valley Post", trust: "normal" },
    ],
    words: [],
  },
  {
    name: "World",
    budget: 6,
    sources: [
      { name: "Northgate Review", trust: "trusted" },
      { name: "Atlas Dispatch", trust: "normal" },
    ],
    words: [],
  },
  {
    name: "Technology",
    budget: 5,
    sources: [
      { name: "Meridian Weekly", trust: "trusted" },
      { name: "Gridline", trust: "normal" },
      { name: "Open Streets Journal", trust: "occasional" },
    ],
    words: ["solar", "batteries"],
  },
  { name: "Sport", budget: 3, sources: [{ name: "Field and Stand", trust: "normal" }], words: [] },
  { name: "Culture", budget: 4, sources: [{ name: "Lantern Arts", trust: "normal" }], words: [] },
];
const technology = sections[2] as SpikeSection;
const leftOut = [
  { label: "Word", text: "Stories that mention “transfer rumours”" },
  { label: "Source", text: "Touchline Weekly" },
];
const catalogue = [
  { name: "Meridian Weekly", note: "In Technology" },
  { name: "Gridline", note: "In Technology" },
  { name: "NASA", note: "Space and science, from the agency" },
  { name: "NIST", note: "Standards and measurement research" },
  { name: "Electronic Frontier Foundation", note: "Digital rights" },
  { name: "European Southern Observatory", note: "Astronomy" },
  { name: "Futurity", note: "Research news from universities" },
];
const trusts: Trust[] = ["trusted", "normal", "occasional"];
const trustWords: Record<Trust, string> = { trusted: "Trusted", normal: "Normal", occasional: "Occasional" };
const trustMeaning: Record<Trust, string> = {
  trusted: "Its stories count for more.",
  normal: "Its stories count as they are.",
  occasional: "Its stories count for less.",
};
const closing = "Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares.";
const stories = (n: number): string => (n === 1 ? "Up to 1 story" : `Up to ${n} stories`);

function Screen({ children, sheet = false }: { children: React.ReactNode; sheet?: boolean }): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={{
        paddingTop: sheet ? space.xl : insets.top + space.s,
        paddingBottom: insets.bottom + space.xxl,
        paddingHorizontal: space.l,
      }}
    >
      {children}
    </ScrollView>
  );
}

function Link({ label, tone = "accent" }: { label: string; tone?: "accent" | "ink" | "muted" }): React.JSX.Element {
  return (
    <Pressable accessibilityRole="button" style={styles.link}>
      <Type role="sectionLabel" tone={tone}>
        {label}
      </Type>
    </Pressable>
  );
}

function TopBar({ start, end }: { start: string; end?: string }): React.JSX.Element {
  return (
    <View style={styles.topBar}>
      <Link label={start} />
      {end === undefined ? null : <Link label={end} />}
    </View>
  );
}

function Heading({ children }: { children: string }): React.JSX.Element {
  return (
    <View style={styles.heading}>
      <Type role="headline" accessibilityRole="header">
        {children}
      </Type>
      <Rule weight="heavy" />
    </View>
  );
}

function Stepper({ value }: { value: number }): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fewer"
        style={[styles.stepperKey, { borderColor: palette.rule }]}
      >
        <Type role="headline">−</Type>
      </Pressable>
      <Type role="byline" style={styles.stepperValue}>
        {stories(value)}
      </Type>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="More"
        style={[styles.stepperKey, { borderColor: palette.rule }]}
      >
        <Type role="headline">+</Type>
      </Pressable>
    </View>
  );
}

/** Three words, the chosen one in ink and underlined, the others muted. */
function TrustChoice({ chosen }: { chosen: Trust }): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={styles.trustRow}>
      {trusts.map((trust) => (
        <Pressable
          key={trust}
          accessibilityRole="radio"
          accessibilityState={{ selected: trust === chosen }}
          style={styles.trustWord}
        >
          <Type role="byline" tone={trust === chosen ? "ink" : "muted"}>
            {trustWords[trust]}
          </Type>
          <View style={[styles.underline, { backgroundColor: trust === chosen ? palette.ink : "transparent" }]} />
        </Pressable>
      ))}
    </View>
  );
}

/* ---------- A: Contents. The editor reads like a paper's contents page; each Section opens on its own page. ---------- */

function ContentsPaper(): React.JSX.Element {
  return (
    <Screen>
      <TopBar start="Done" />
      <Type role="sectionTitle" accessibilityRole="header">
        {paperName}
      </Type>
      <Type role="summary" tone="muted" style={styles.under}>
        Changes print in tomorrow’s paper.
      </Type>
      <Heading>Sections</Heading>
      {sections.map((section, index) => (
        <View key={section.name}>
          {index > 0 ? <Rule /> : null}
          <Pressable accessibilityRole="button" style={styles.contentsRow}>
            <View style={styles.contentsHead}>
              <Type role="headline">{section.name}</Type>
              <Type role="byline" tone="muted">
                {stories(section.budget)}
              </Type>
            </View>
            <Type role="summary" tone="muted">
              {section.sources.map((source) => source.name).join(", ")}
            </Type>
          </Pressable>
        </View>
      ))}
      <Link label="Add a section" />
      <Heading>Left out</Heading>
      {leftOut.map((entry) => (
        <View key={entry.text} style={styles.leftOutRow}>
          <Type role="summary" style={styles.flex}>
            {entry.text}
          </Type>
          <Link label="Bring back" />
        </View>
      ))}
      <Link label="Leave out a word or a source" />
      <Rule />
      <Type role="summary" tone="muted" style={styles.closing}>
        {closing}
      </Type>
    </Screen>
  );
}

function ContentsSection(): React.JSX.Element {
  return (
    <Screen>
      <TopBar start="The Morning Brief, yours" />
      <Type role="sectionTitle" accessibilityRole="header">
        {technology.name}
      </Type>
      <View style={styles.under}>
        <Stepper value={technology.budget} />
      </View>
      <Heading>Sources</Heading>
      {technology.sources.map((source, index) => (
        <View key={source.name}>
          {index > 0 ? <Rule /> : null}
          <View style={styles.sourceRow}>
            <Type role="headlineBrief">{source.name}</Type>
            <TrustChoice chosen={source.trust} />
          </View>
        </View>
      ))}
      <Link label="Add a source" />
      <Heading>Words Technology looks for</Heading>
      <Type role="summary" tone="muted" style={styles.under}>
        A story from any of your sources that mentions one of these comes here.
      </Type>
      {technology.words.map((word) => (
        <View key={word} style={styles.leftOutRow}>
          <Type role="summary" style={styles.flex}>
            “{word}”
          </Type>
          <Link label="Remove" />
        </View>
      ))}
      <Link label="Add a word" />
      <Rule />
      <Link label="Rename Technology" />
      <Link label="Remove Technology" tone="ink" />
    </Screen>
  );
}

function ContentsAddSource(): React.JSX.Element {
  return (
    <Screen sheet>
      <TopBar start="Cancel" />
      <Type role="sectionTitle" accessibilityRole="header">
        Add a source to Technology
      </Type>
      <Type role="summary" tone="muted" style={styles.under}>
        Sources we have checked: each allows its stories to be shown here.
      </Type>
      <Rule weight="heavy" />
      {catalogue.map((source, index) => (
        <View key={source.name}>
          {index > 0 ? <Rule /> : null}
          <View style={styles.leftOutRow}>
            <View style={styles.flex}>
              <Type role="headlineBrief">{source.name}</Type>
              <Type role="byline" tone="muted">
                {source.note}
              </Type>
            </View>
            {source.note.startsWith("In ") ? null : <Link label="Add" />}
          </View>
        </View>
      ))}
    </Screen>
  );
}

/* ---------- B: Proof. One page shaped like the Edition itself, marked up in place; small sheets change one thing. ---------- */

function ProofPaper(): React.JSX.Element {
  const palette = usePalette();
  return (
    <Screen>
      <TopBar start="Done" end="Rename" />
      <View style={styles.proofMast}>
        <Type role="mastheadSmall" style={styles.centre}>
          {paperName}
        </Type>
        <Type role="dateline" tone="muted" style={styles.centre}>
          Proof for tomorrow’s paper
        </Type>
      </View>
      <Rule weight="heavy" />
      {sections.map((section) => (
        <View key={section.name} style={styles.proofSection}>
          <View style={styles.contentsHead}>
            <Type role="sectionTitle">{section.name}</Type>
            <Link label={stories(section.budget)} />
          </View>
          <Rule />
          {section.sources.map((source) => (
            <Pressable key={source.name} accessibilityRole="button" style={styles.proofSource}>
              <Type role="summary" style={styles.flex}>
                {source.name}
              </Type>
              <Type role="byline" tone={source.trust === "normal" ? "muted" : "accent"}>
                {trustWords[source.trust]}
              </Type>
            </Pressable>
          ))}
          {section.words.length === 0 ? null : (
            <Type role="summary" tone="muted" style={styles.under}>
              Also stories that mention {section.words.map((word) => `“${word}”`).join(" or ")}
            </Type>
          )}
          <View style={[styles.proofAdd, { borderColor: palette.rule }]}>
            <Link label="Add a source or a word" />
          </View>
        </View>
      ))}
      <Link label="Add a section" />
      <Rule weight="heavy" />
      <Type role="sectionTitle" style={styles.proofSection}>
        Left out of every section
      </Type>
      {leftOut.map((entry) => (
        <Pressable key={entry.text} accessibilityRole="button" style={styles.proofSource}>
          <Type role="summary" style={styles.flex}>
            {entry.text}
          </Type>
        </Pressable>
      ))}
      <Type role="summary" tone="muted" style={styles.closing}>
        {closing}
      </Type>
    </Screen>
  );
}

function ProofTrustSheet(): React.JSX.Element {
  return (
    <Screen sheet>
      <Type role="sectionTitle" accessibilityRole="header">
        Meridian Weekly
      </Type>
      <Type role="summary" tone="muted" style={styles.under}>
        In Technology
      </Type>
      <Rule weight="heavy" />
      {trusts.map((trust, index) => (
        <View key={trust}>
          {index > 0 ? <Rule /> : null}
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: trust === "trusted" }}
            style={styles.choiceRow}
          >
            <View style={styles.flex}>
              <Type role="headlineBrief">{trustWords[trust]}</Type>
              <Type role="summary" tone="muted">
                {trustMeaning[trust]}
              </Type>
            </View>
            <Type role="sectionLabel" tone="accent">
              {trust === "trusted" ? "Chosen" : ""}
            </Type>
          </Pressable>
        </View>
      ))}
      <Rule weight="heavy" />
      <Link label="Move to another section" />
      <Link label="Take out of Technology" tone="ink" />
    </Screen>
  );
}

function ProofBudgetSheet(): React.JSX.Element {
  return (
    <Screen sheet>
      <Type role="sectionTitle" accessibilityRole="header">
        Sport
      </Type>
      <Type role="summary" tone="muted" style={styles.under}>
        How many stories Sport prints, at most. On a quiet day it prints fewer.
      </Type>
      <Rule weight="heavy" />
      <View style={styles.bigStepper}>
        <Stepper value={3} />
      </View>
      <Rule />
      <Link label="Rename Sport" />
      <Link label="Move Sport up" />
      <Link label="Move Sport down" />
      <Link label="Remove Sport" tone="ink" />
    </Screen>
  );
}

/* ---------- C: Ledger. The "Why is this here?" ledger, made editable: a label, the rule in words, a tap to change it. ---------- */

function LedgerRow({
  label,
  text,
  action = "Change",
}: {
  label: string;
  text: string;
  action?: string;
}): React.JSX.Element {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= 1.5;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${text}. ${action}`}
      style={[styles.ledgerRow, stacked && styles.ledgerStacked]}
    >
      <Type role="byline" tone="muted" style={stacked ? undefined : styles.ledgerLabel}>
        {label}
      </Type>
      <Type role="summary" style={styles.flex}>
        {text}
      </Type>
      <Type role="sectionLabel" tone="accent">
        {action}
      </Type>
    </Pressable>
  );
}

function Ledger({ rows }: { rows: { label: string; text: string; action?: string }[] }): React.JSX.Element {
  return (
    <View>
      {rows.map((row, index) => (
        <View key={`${row.label}-${row.text}`}>
          {index > 0 ? <Rule /> : null}
          <LedgerRow {...row} />
        </View>
      ))}
    </View>
  );
}

function LedgerPaper(): React.JSX.Element {
  return (
    <Screen>
      <TopBar start="Done" />
      <Type role="sectionTitle" accessibilityRole="header">
        Your paper’s rules
      </Type>
      <Type role="summary" tone="muted" style={styles.under}>
        Change one, and tomorrow’s paper follows it.
      </Type>
      <Rule weight="heavy" />
      <Ledger
        rows={[
          { label: "Name", text: paperName },
          ...sections.map((section) => ({
            label: section.name,
            text: `${stories(section.budget)}, from ${section.sources.map((source) => source.name).join(", ")}${section.words.length > 0 ? `, and stories that mention ${section.words.map((word) => `“${word}”`).join(" or ")}` : ""}.`,
            action: "Open",
          })),
          { label: "Left out", text: "Stories that mention “transfer rumours”, and Touchline Weekly." },
        ]}
      />
      <Link label="Add a section" />
      <Rule weight="heavy" />
      <Heading>Every section</Heading>
      <Type role="summary" style={styles.under}>
        At most 2 stories from one source in a section.
      </Type>
      <Type role="summary" style={styles.under}>
        A source you count as trusted counts for more, and one you count as occasional for less.
      </Type>
      <Type role="summary" tone="muted" style={styles.closing}>
        {closing}
      </Type>
    </Screen>
  );
}

function LedgerSection(): React.JSX.Element {
  return (
    <Screen>
      <TopBar start="Your paper’s rules" />
      <Type role="sectionTitle" accessibilityRole="header">
        Technology
      </Type>
      <Rule weight="heavy" />
      <Ledger
        rows={[
          { label: "Stories", text: "Up to 5" },
          ...technology.sources.map((source) => ({
            label: "Source",
            text: `${source.name}. ${trustWords[source.trust]}: ${trustMeaning[source.trust].toLowerCase()}`,
          })),
          { label: "Looks for", text: "Stories from any source that mention “solar” or “batteries”." },
        ]}
      />
      <Link label="Add a source" />
      <Link label="Add a word" />
      <Rule />
      <Link label="Rename Technology" />
      <Link label="Remove Technology" tone="ink" />
    </Screen>
  );
}

function LedgerChange(): React.JSX.Element {
  return (
    <Screen sheet>
      <TopBar start="Cancel" end="Save" />
      <Type role="sectionTitle" accessibilityRole="header">
        Meridian Weekly in Technology
      </Type>
      <Rule weight="heavy" />
      <View style={styles.ledgerEdit}>
        <Type role="byline" tone="muted">
          Trust
        </Type>
        <TrustChoice chosen="trusted" />
        <Type role="summary" tone="muted">
          {trustMeaning.trusted}
        </Type>
      </View>
      <Rule />
      <View style={styles.ledgerEdit}>
        <Type role="byline" tone="muted">
          Section
        </Type>
        <Type role="summary">Technology</Type>
        <Link label="Move to another section" />
      </View>
      <Rule />
      <Link label="Take Meridian Weekly out of your paper" tone="ink" />
    </Screen>
  );
}

const screens: Record<string, Record<string, () => React.JSX.Element>> = {
  A: { "1": ContentsPaper, "2": ContentsSection, "3": ContentsAddSource },
  B: { "1": ProofPaper, "2": ProofTrustSheet, "3": ProofBudgetSheet },
  C: { "1": LedgerPaper, "2": LedgerSection, "3": LedgerChange },
};

export function EditorSpike({ direction, screen }: { direction: string; screen: string }): React.JSX.Element {
  const Shown = screens[direction]?.[screen] ?? ContentsPaper;
  return <Shown />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centre: { textAlign: "center" },
  under: { marginTop: space.xs, marginBottom: space.m },
  link: { minHeight: touchTarget, justifyContent: "center", alignSelf: "flex-start" },
  topBar: { flexDirection: "row", justifyContent: "space-between", marginBottom: space.s },
  heading: { marginTop: space.xl, gap: space.xs, marginBottom: space.xs },
  contentsRow: { paddingVertical: space.m, gap: space.xs, minHeight: touchTarget },
  contentsHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: space.s,
  },
  leftOutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    minHeight: touchTarget,
    paddingVertical: space.xs,
  },
  sourceRow: { paddingVertical: space.m, gap: space.s },
  trustRow: { flexDirection: "row", flexWrap: "wrap", gap: space.l },
  trustWord: { minHeight: touchTarget, justifyContent: "center" },
  underline: { height: 2, marginTop: 2 },
  stepper: { flexDirection: "row", alignItems: "center", gap: space.m },
  stepperKey: {
    width: touchTarget,
    height: touchTarget,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: { minWidth: 110, textAlign: "center" },
  bigStepper: { paddingVertical: space.xl, alignItems: "center" },
  closing: { marginTop: space.xl },
  proofMast: { alignItems: "center", paddingVertical: space.m, gap: space.xs },
  proofSection: { marginTop: space.xl },
  proofSource: { flexDirection: "row", alignItems: "center", minHeight: touchTarget, gap: space.m },
  proofAdd: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: space.xs },
  choiceRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: space.m,
    gap: space.m,
    minHeight: touchTarget,
  },
  ledgerRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.m,
    paddingVertical: space.m,
    minHeight: touchTarget,
  },
  ledgerStacked: { flexDirection: "column", alignItems: "flex-start", gap: space.xs },
  ledgerLabel: { width: 84 },
  ledgerEdit: { paddingVertical: space.m, gap: space.s },
});
