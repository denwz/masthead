import {
  maxSectionBudget,
  type MissingFeed,
  type Paper,
  type PaperEdit,
  type TrustTier,
  trustTiers,
} from "@slowpaper/core";
import {
  EditorHeading,
  EditorRow,
  Rule,
  space,
  StateMessage,
  Stepper,
  TextLink,
  Type,
  WordChoice,
} from "@slowpaper/ui";
import { Alert, StyleSheet, View } from "react-native";

import { router } from "../app-shell/Router";
import { lastPrintedEdition } from "../edition/CurrentEdition";
import { knownNames, nameOf } from "./Catalogue";
import { EditorPage, NoPaper } from "./EditorPage";
import { makeEdit, useEditedPaper } from "./EditSession";
import {
  addSourceLabel,
  addWordLabel,
  budgetLabel,
  fewerStories,
  keepLabel,
  moreStories,
  moveDown,
  moveUp,
  noSources,
  quoted,
  removeLabel,
  removeNamed,
  removeSectionQuestion,
  renameNamed,
  sectionGone,
  sourcesHeading,
  trustGroupLabel,
  trustWords,
  wordsHeading,
  wordsLine,
} from "./EditWords";
import { changeLanguageLabel, changeLanguageOf, sourceDetail } from "./SiteWords";

function back(): void {
  router.back();
}

const trustOptions = trustTiers.map((tier) => ({ value: tier, label: trustWords[tier] }));

/** Why a source the reader added had nothing for the last paper, if it was in it. */
function missingFromLastPaper(sourceId: string): MissingFeed | null {
  const printed = lastPrintedEdition()?.paper.rules?.sources ?? [];
  return printed.find((source) => source.sourceId === sourceId)?.feed?.missing ?? null;
}

/** Asks first only when the Section has sources (decision 8). */
export function confirmRemoval(name: string, sources: number, remove: () => void): void {
  if (sources === 0) {
    remove();
    return;
  }
  const question = removeSectionQuestion(name, sources);
  Alert.alert(question.title, question.body, [
    { text: keepLabel, style: "cancel" },
    { text: removeLabel, style: "destructive", onPress: remove },
  ]);
}

/** One Section's page (decision 6): its budget, its sources and their trust, and the words it looks for. */
export function SectionEditor({
  paper,
  sectionId,
  names,
  missing = missingFromLastPaper,
  edit = makeEdit,
}: {
  paper: Paper;
  sectionId: string;
  names: Record<string, string>;
  missing?: (sourceId: string) => MissingFeed | null;
  edit?: (change: PaperEdit) => void;
}): React.JSX.Element {
  const index = paper.sections.findIndex((candidate) => candidate.id === sectionId);
  const section = paper.sections[index];
  if (section === undefined) {
    return (
      <View style={styles.missing}>
        <StateMessage title={sectionGone.title} body={sectionGone.body} action={{ label: paper.name, onPress: back }} />
      </View>
    );
  }
  const sources = paper.sources.filter((source) => source.sectionId === sectionId);
  const words = paper.rules.flatMap((rule) =>
    rule.kind === "section_keyword" && rule.sectionId === sectionId ? [rule.keyword] : [],
  );
  return (
    <EditorPage back={{ label: paper.name, onPress: back }} title={section.name} testID="section-editor">
      <View style={styles.stepper}>
        <Stepper
          label={budgetLabel(section.budget)}
          value={section.budget}
          min={1}
          max={maxSectionBudget}
          fewerLabel={fewerStories}
          moreLabel={moreStories}
          onChange={(budget) => edit({ kind: "setBudget", sectionId, budget })}
        />
      </View>
      <EditorHeading title={sourcesHeading} />
      {sources.length === 0 ? (
        <Type role="summary" tone="muted" style={styles.empty}>
          {noSources}
        </Type>
      ) : null}
      {sources.map((source, position) => {
        const name = nameOf(source.sourceId, names);
        return (
          <View key={source.sourceId} style={styles.source}>
            {position > 0 ? <Rule /> : null}
            <EditorRow
              title={name}
              detail={
                source.feed === undefined
                  ? undefined
                  : sourceDetail(source.feed.url, source.feed.language, missing(source.sourceId))
              }
              action={{
                label: removeLabel,
                accessibilityLabel: removeNamed(name),
                onPress: () => edit({ kind: "removeSource", sourceId: source.sourceId }),
              }}
            />
            <WordChoice<TrustTier>
              accessibilityLabel={trustGroupLabel(name)}
              options={trustOptions}
              chosen={source.trust}
              onChoose={(trust) => edit({ kind: "setTrust", sourceId: source.sourceId, trust })}
            />
            {source.feed === undefined ? null : (
              <TextLink
                label={changeLanguageLabel}
                accessibilityLabel={changeLanguageOf(name)}
                role="button"
                onPress={() => router.push({ pathname: "/edit/language", params: { sourceId: source.sourceId } })}
              />
            )}
          </View>
        );
      })}
      <TextLink
        label={addSourceLabel}
        role="button"
        onPress={() => router.push({ pathname: "/edit/add-source/[id]", params: { id: sectionId } })}
      />
      <EditorHeading title={wordsHeading(section.name)} />
      <Type role="summary" tone="muted" style={styles.empty}>
        {wordsLine}
      </Type>
      {words.map((word) => (
        <EditorRow
          key={word}
          title={quoted(word)}
          action={{
            label: removeLabel,
            accessibilityLabel: removeNamed(quoted(word)),
            onPress: () => edit({ kind: "removeSectionWord", sectionId, word }),
          }}
        />
      ))}
      <TextLink
        label={addWordLabel}
        role="button"
        onPress={() => router.push({ pathname: "/edit/field", params: { kind: "addWord", sectionId } })}
      />
      <View style={styles.rule}>
        <Rule />
      </View>
      <TextLink
        label={renameNamed(section.name)}
        role="button"
        onPress={() => router.push({ pathname: "/edit/field", params: { kind: "renameSection", sectionId } })}
      />
      {index > 0 ? (
        <TextLink
          label={moveUp(section.name)}
          role="button"
          onPress={() => edit({ kind: "moveSection", sectionId, by: -1 })}
        />
      ) : null}
      {index < paper.sections.length - 1 ? (
        <TextLink
          label={moveDown(section.name)}
          role="button"
          onPress={() => edit({ kind: "moveSection", sectionId, by: 1 })}
        />
      ) : null}
      <TextLink
        label={removeNamed(section.name)}
        role="button"
        tone="ink"
        onPress={() =>
          confirmRemoval(section.name, sources.length, () => {
            edit({ kind: "removeSection", sectionId });
            back();
          })
        }
      />
    </EditorPage>
  );
}

export function SectionEditorScreen({ sectionId }: { sectionId: string }): React.JSX.Element {
  const paper = useEditedPaper();
  return paper === null ? <NoPaper /> : <SectionEditor paper={paper} sectionId={sectionId} names={knownNames(paper)} />;
}

const styles = StyleSheet.create({
  missing: { flex: 1, justifyContent: "center", paddingHorizontal: space.l },
  stepper: { marginTop: space.m },
  empty: { marginVertical: space.s },
  source: { paddingBottom: space.s },
  rule: { marginTop: space.l },
});
