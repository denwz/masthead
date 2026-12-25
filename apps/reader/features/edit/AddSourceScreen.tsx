import { type Paper, type PaperEdit, starterPapersPrinting } from "@slowpaper/core";
import { EditorRow, Rule, space, StateMessage } from "@slowpaper/ui";
import { StyleSheet, View } from "react-native";

import { router } from "../app-shell/Router";
import { type CatalogueState, useCatalogue } from "./Catalogue";
import { EditorPage, NoPaper } from "./EditorPage";
import { makeEdit, useEditedPaper } from "./EditSession";
import {
  addLabel,
  addSourceLine,
  addSourceTitle,
  cancelLabel,
  catalogueFailed,
  catalogueOffline,
  inYourSection,
  printedIn,
} from "./EditWords";

function close(): void {
  router.back();
}

/** The add-a-source sheet (decision 6): every reviewed source, and where those already in the Paper are. */
export function AddSource({
  paper,
  sectionId,
  catalogue,
  retry,
  edit = makeEdit,
}: {
  paper: Paper;
  sectionId: string;
  catalogue: CatalogueState;
  retry: () => void;
  edit?: (change: PaperEdit) => void;
}): React.JSX.Element {
  const section = paper.sections.find((candidate) => candidate.id === sectionId);
  const sectionName = (id: string | null): string =>
    paper.sections.find((candidate) => candidate.id === id)?.name ?? paper.name;
  let body: React.JSX.Element | null;
  switch (catalogue.kind) {
    case "loading":
      body = null;
      break;
    case "offline":
      body = <StateMessage title={catalogueOffline.title} body={catalogueOffline.body} />;
      break;
    case "failed":
      body = (
        <StateMessage
          title={catalogueFailed.title}
          body={catalogueFailed.body}
          action={{ label: catalogueFailed.action, onPress: retry }}
        />
      );
      break;
    case "ready": {
      const sources = Object.entries(catalogue.names).sort(([, a], [, b]) => a.localeCompare(b, "en-GB"));
      body = (
        <View>
          {sources.map(([sourceId, name], index) => {
            const inPaper = paper.sources.find((source) => source.sourceId === sourceId);
            return (
              <View key={sourceId}>
                {index > 0 ? <Rule /> : null}
                <EditorRow
                  title={name}
                  detail={
                    inPaper === undefined
                      ? printedIn(starterPapersPrinting(sourceId))
                      : inYourSection(sectionName(inPaper.sectionId))
                  }
                  action={
                    inPaper === undefined
                      ? {
                          label: addLabel,
                          accessibilityLabel: `${addLabel} ${name}`,
                          onPress: () => {
                            edit({ kind: "addSource", sectionId, sourceId });
                            close();
                          },
                        }
                      : undefined
                  }
                />
              </View>
            );
          })}
        </View>
      );
      break;
    }
  }
  return (
    <EditorPage
      back={{ label: cancelLabel, onPress: close }}
      title={addSourceTitle(section?.name ?? paper.name)}
      line={addSourceLine}
      testID="add-source"
    >
      <View style={styles.list}>
        <Rule weight="heavy" tone="ink" />
        {body}
      </View>
    </EditorPage>
  );
}

export function AddSourceScreen({ sectionId }: { sectionId: string }): React.JSX.Element {
  const paper = useEditedPaper();
  const { state, retry } = useCatalogue();
  return paper === null ? (
    <NoPaper />
  ) : (
    <AddSource paper={paper} sectionId={sectionId} catalogue={state} retry={retry} />
  );
}

const styles = StyleSheet.create({
  list: { marginTop: space.m },
});
