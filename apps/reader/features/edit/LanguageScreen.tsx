import type { Paper, PaperEdit } from "@slowpaper/core";

import { router } from "../app-shell/Router";
import { EditorPage, NoPaper } from "./EditorPage";
import { makeEdit, useEditedPaper } from "./EditSession";
import { cancelLabel } from "./EditWords";
import { LanguagePicker } from "./LanguagePicker";
import { languageOfSource, sourceGone } from "./SiteWords";

function close(): void {
  router.back();
}

/** The sheet that corrects the language of a source the reader added, because feeds get it wrong (spec 017, item 5). */
export function SourceLanguage({
  paper,
  sourceId,
  edit = makeEdit,
}: {
  paper: Paper;
  sourceId: string;
  edit?: (change: PaperEdit) => void;
}): React.JSX.Element {
  const feed = paper.sources.find((source) => source.sourceId === sourceId)?.feed;
  if (feed === undefined) {
    return (
      <EditorPage back={{ label: cancelLabel, onPress: close }} title={sourceGone.title} line={sourceGone.body}>
        {null}
      </EditorPage>
    );
  }
  return (
    <EditorPage back={{ label: cancelLabel, onPress: close }} title={languageOfSource(feed.name)} testID="language">
      <LanguagePicker
        chosen={feed.language}
        onChoose={(language) => {
          edit({ kind: "setLanguage", sourceId, language });
          close();
        }}
      />
    </EditorPage>
  );
}

export function LanguageScreen({ sourceId }: { sourceId: string }): React.JSX.Element {
  const paper = useEditedPaper();
  return paper === null ? <NoPaper /> : <SourceLanguage paper={paper} sourceId={sourceId} />;
}
