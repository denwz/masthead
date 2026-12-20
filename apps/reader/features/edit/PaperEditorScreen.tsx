import type { Paper, PaperEdit, Rule } from "@masthead/core";
import { EditorHeading, EditorRow, space, StateMessage, TextLink, Type } from "@masthead/ui";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { nameOf, useNames } from "./Catalogue";
import { EditorPage } from "./EditorPage";
import { applyEdit, editingFrom, useEditedPaper } from "./EditSession";
import {
  addSectionLabel,
  bringBackLabel,
  bringBackNamed,
  budgetLabel,
  changesLine,
  closingLine,
  doneLabel,
  firstPrintLine,
  leaveOutLabel,
  leftOutHeading,
  leftOutWord,
  noSections,
  renameNamed,
  sectionsHeading,
} from "./EditWords";

function close(): void {
  router.back();
}

export function makeEdit(change: PaperEdit): void {
  applyEdit(change).catch((cause: unknown) => console.error("The edit could not be made", cause));
}

function sourcesOf(paper: Paper, sectionId: string, names: Record<string, string>): string | undefined {
  const sources = paper.sources.filter((source) => source.sectionId === sectionId);
  return sources.length === 0 ? undefined : sources.map((source) => nameOf(source.sourceId, names)).join(", ");
}

function leftOutText(rule: Rule, names: Record<string, string>): string | null {
  switch (rule.kind) {
    case "exclude_keyword":
      return leftOutWord(rule.keyword);
    case "mute_source":
      return nameOf(rule.sourceId, names);
    case "section_keyword":
      return null;
  }
}

/** The editor's first page (decision 6): the Paper's name, its Sections, and what it leaves out. */
export function PaperEditor({
  paper,
  names,
  isCopy = false,
  edit = makeEdit,
}: {
  paper: Paper;
  names: Record<string, string>;
  /** Made from the Starter Paper being read, so it prints once the reader is done. */
  isCopy?: boolean;
  edit?: (change: PaperEdit) => void;
}): React.JSX.Element {
  const leftOut = paper.rules.flatMap((rule) => {
    const text = leftOutText(rule, names);
    return text === null ? [] : [{ rule, text }];
  });
  return (
    <EditorPage
      back={{ label: doneLabel, onPress: close }}
      title={paper.name}
      line={isCopy ? firstPrintLine : changesLine}
      testID="editor"
    >
      <TextLink
        label={renameNamed(paper.name)}
        role="button"
        onPress={() => router.push({ pathname: "/edit/field", params: { kind: "renamePaper" } })}
      />
      <EditorHeading title={sectionsHeading} />
      {paper.sections.length === 0 ? (
        <Type role="summary" tone="muted" style={styles.empty}>
          {noSections.body}
        </Type>
      ) : null}
      {paper.sections.map((section) => (
        <EditorRow
          key={section.id}
          title={section.name}
          size="section"
          aside={budgetLabel(section.budget)}
          detail={sourcesOf(paper, section.id, names)}
          onPress={() => router.push({ pathname: "/edit/section/[id]", params: { id: section.id } })}
        />
      ))}
      <TextLink
        label={addSectionLabel}
        role="button"
        onPress={() => router.push({ pathname: "/edit/field", params: { kind: "addSection" } })}
      />
      <EditorHeading title={leftOutHeading} />
      {leftOut.map(({ rule, text }) => (
        <EditorRow
          key={text}
          title={text}
          action={{
            label: bringBackLabel,
            accessibilityLabel: bringBackNamed(text),
            onPress: () => edit({ kind: "bringBack", rule }),
          }}
        />
      ))}
      <TextLink
        label={leaveOutLabel}
        role="button"
        onPress={() => router.push({ pathname: "/edit/field", params: { kind: "leaveOut" } })}
      />
      <Type role="summary" tone="muted" style={styles.closing}>
        {closingLine}
      </Type>
    </EditorPage>
  );
}

export function PaperEditorScreen(): React.JSX.Element {
  const paper = useEditedPaper();
  const names = useNames();
  if (paper === null) {
    return (
      <View style={styles.missing}>
        <StateMessage title={noSections.title} body={noSections.body} action={{ label: doneLabel, onPress: close }} />
      </View>
    );
  }
  return <PaperEditor paper={paper} names={names} isCopy={editingFrom() !== undefined} />;
}

const styles = StyleSheet.create({
  missing: { flex: 1, justifyContent: "center", paddingHorizontal: space.l },
  empty: { marginVertical: space.s },
  closing: { marginTop: space.xl },
});
