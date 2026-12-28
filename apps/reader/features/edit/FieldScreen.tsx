import type { Paper, PaperEdit } from "@slowpaper/core";
import { EditorField, EditorHeading, EditorRow, space, TextLink, Type } from "@slowpaper/ui";
import { useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";

import { router } from "../app-shell/Router";
import { knownNames, nameOf } from "./Catalogue";
import { EditorPage, NoPaper } from "./EditorPage";
import { PaperNotSaved } from "../own/OwnPaperStore";
import { applyEdit, useEditedPaper } from "./EditSession";
import {
  alreadyThere,
  cancelLabel,
  fieldWords,
  leaveOutSourceLabel,
  leaveOutSourcesHeading,
  notSaved,
  saveLabel,
  wholeWordsLine,
} from "./EditWords";

export type FieldKind = keyof typeof fieldWords;

export function isFieldKind(value: string | undefined): value is FieldKind {
  return value !== undefined && value in fieldWords;
}

function close(): void {
  router.back();
}

/** The edit a field's text makes, for the sheet's kind. */
export function fieldEdit(kind: FieldKind, text: string, sectionId: string): PaperEdit {
  switch (kind) {
    case "renamePaper":
      return { kind: "renamePaper", name: text };
    case "addSection":
      return { kind: "addSection", name: text };
    case "renameSection":
      return { kind: "renameSection", sectionId, name: text };
    case "addWord":
      return { kind: "addSectionWord", sectionId, word: text };
    case "leaveOut":
      return { kind: "leaveOutWord", word: text };
  }
}

function startingText(kind: FieldKind, paper: Paper, sectionId: string): string {
  switch (kind) {
    case "renamePaper":
      return paper.name;
    case "renameSection":
      return paper.sections.find((section) => section.id === sectionId)?.name ?? "";
    default:
      return "";
  }
}

/**
 * The one-field sheet (decision 6), for a name or a word; leaving out also lists the Paper's sources. An edit
 * that does not fit, such as a word already there, says so and keeps the sheet open.
 */
export function Field({
  kind,
  paper,
  sectionId,
  names,
  edit = applyEdit,
}: {
  kind: FieldKind;
  paper: Paper;
  sectionId: string;
  names: Record<string, string>;
  edit?: (change: PaperEdit) => Promise<void>;
}): React.JSX.Element {
  const [text, setText] = useState(() => startingText(kind, paper, sectionId));
  const [refused, setRefused] = useState<string | null>(null);
  const words = fieldWords[kind];

  const submit = async (change: PaperEdit): Promise<void> => {
    try {
      await edit(change);
    } catch (cause) {
      const said = cause instanceof PaperNotSaved ? notSaved : alreadyThere;
      setRefused(said);
      AccessibilityInfo.announceForAccessibility(said);
      return;
    }
    close();
  };
  const save = (): void => {
    if (text.trim().length > 0) {
      submit(fieldEdit(kind, text, sectionId));
    }
  };
  const muted = new Set(paper.rules.flatMap((rule) => (rule.kind === "mute_source" ? [rule.sourceId] : [])));

  return (
    <EditorPage
      back={{ label: cancelLabel, onPress: close }}
      title={words.title}
      line={kind === "leaveOut" ? wholeWordsLine : undefined}
      testID="field"
    >
      <View style={styles.field}>
        <Type role="byline" tone="muted">
          {words.label}
        </Type>
        <EditorField
          label={words.label}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setRefused(null);
          }}
          onSubmit={save}
        />
        {refused === null ? null : (
          <Type role="summary" tone="ink">
            {refused}
          </Type>
        )}
        <TextLink label={saveLabel} role="button" onPress={save} />
      </View>
      {kind === "leaveOut" ? (
        <View>
          <EditorHeading title={leaveOutSourcesHeading} />
          {paper.sources
            .filter((source) => !muted.has(source.sourceId))
            .map((source) => {
              const name = nameOf(source.sourceId, names);
              return (
                <EditorRow
                  key={source.sourceId}
                  title={name}
                  action={{
                    label: leaveOutSourceLabel,
                    accessibilityLabel: `${leaveOutSourceLabel} ${name}`,
                    onPress: () => {
                      submit({ kind: "leaveOutSource", sourceId: source.sourceId });
                    },
                  }}
                />
              );
            })}
        </View>
      ) : null}
    </EditorPage>
  );
}

export function FieldScreen({ kind, sectionId }: { kind: FieldKind; sectionId: string }): React.JSX.Element {
  const paper = useEditedPaper();
  return paper === null ? (
    <NoPaper />
  ) : (
    <Field kind={kind} paper={paper} sectionId={sectionId} names={knownNames(paper)} />
  );
}

const styles = StyleSheet.create({
  field: { marginTop: space.l, gap: space.s },
});
