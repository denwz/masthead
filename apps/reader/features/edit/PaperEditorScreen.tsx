import type { Paper, PaperEdit, Rule } from "@slowpaper/core";
import { EditorHeading, EditorRow, space, TextLink, Type, WordSwitch } from "@slowpaper/ui";
import { StyleSheet } from "react-native";

import { router } from "../app-shell/Router";
import { type CrosswordStore, crosswordStore, useCrossword } from "../crossword/CrosswordStore";
import {
  crosswordHeading,
  crosswordSwitch,
  crosswordSwitchLine,
  crosswordSwitchWords,
} from "../crossword/CrosswordWords";
import { knownNames, nameOf } from "./Catalogue";
import { EditorPage, NoPaper } from "./EditorPage";
import { editingFrom, makeEdit, useEditedPaper } from "./EditSession";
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
  crossword = crosswordStore,
}: {
  paper: Paper;
  names: Record<string, string>;
  /** Made from the Starter Paper being read, so it prints once the reader is done. */
  isCopy?: boolean;
  edit?: (change: PaperEdit) => void;
  /** The crossword's switch, which holds for every paper; tests pass their own. */
  crossword?: CrosswordStore;
}): React.JSX.Element {
  const leftOut = paper.rules.flatMap((rule) => {
    const text = leftOutText(rule, names);
    return text === null ? [] : [{ rule, text }];
  });
  const { isOn } = useCrossword(crossword);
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
      <EditorHeading title={crosswordHeading} />
      <WordSwitch
        label={crosswordSwitch}
        on={isOn}
        onWord={crosswordSwitchWords.on}
        offWord={crosswordSwitchWords.off}
        onChange={crossword.turn}
      />
      <Type role="summary" tone="muted">
        {crosswordSwitchLine}
      </Type>
      <Type role="summary" tone="muted" style={styles.closing}>
        {closingLine}
      </Type>
    </EditorPage>
  );
}

export function PaperEditorScreen(): React.JSX.Element {
  const paper = useEditedPaper();
  return paper === null ? (
    <NoPaper />
  ) : (
    <PaperEditor paper={paper} names={knownNames(paper)} isCopy={editingFrom() !== undefined} />
  );
}

const styles = StyleSheet.create({
  empty: { marginVertical: space.s },
  closing: { marginTop: space.xl },
});
