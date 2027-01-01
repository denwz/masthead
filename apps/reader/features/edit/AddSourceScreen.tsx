import {
  feedSourceId,
  mostReaderFeeds,
  type Paper,
  type PaperEdit,
  readsFromRight,
  silenceOf,
  starterPapersPrinting,
} from "@slowpaper/core";
import {
  EditorField,
  EditorHeading,
  EditorRow,
  Rule,
  space,
  StateMessage,
  StoryReading,
  TextLink,
  Type,
} from "@slowpaper/ui";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";

import { router } from "../app-shell/Router";
import type { Feed, FeedChoice } from "../feeds/FindFeed";
import { type LookedFor, lookForFeed } from "../feeds/LookForFeed";
import { type CatalogueState, sitesThatDeclined, useCatalogue } from "./Catalogue";
import { EditorPage, NoPaper } from "./EditorPage";
import { makeEdit, useEditedPaper } from "./EditSession";
import {
  addLabel,
  addSourceLine,
  addSourceTitle,
  cancelLabel,
  catalogueFailed,
  catalogueOffline,
  doneLabel,
  inYourSection,
  printedIn,
} from "./EditWords";
import { LanguagePicker } from "./LanguagePicker";
import {
  addressHint,
  addressLabel,
  addTo,
  alreadyIn,
  backLabel,
  changeLabel,
  checkedHeading,
  emptyFeed,
  foundAt,
  hostOf,
  languageLabel,
  lookAgainLabel,
  lookingAt,
  lookLabel,
  nameLabel,
  newestHeading,
  problemOf,
  severalFound,
  type SiteProblem,
  stopLookingLabel,
  stoppedFeed,
  tooMany,
  whoFetches,
} from "./SiteWords";

/** How many of a site's stories the reader sees before adding it (spec 017, item 2). */
const storiesShown = 3;

function close(): void {
  router.back();
}

type FoundSite = { site: string; feed: Feed; name: string; language: string | null };

type Search =
  | { kind: "typing" }
  | { kind: "looking"; site: string }
  | { kind: "problem"; problem: SiteProblem }
  | { kind: "several"; site: string; choices: FeedChoice[] }
  | { kind: "found"; found: FoundSite; isChanging: boolean };

export type Look = (address: string, signal: AbortSignal) => Promise<LookedFor>;

const lookFromPhone: Look = (address, signal) => lookForFeed(address, { declinedSites: sitesThatDeclined, signal });

/** A site as the reader typed it, for the words about it. */
function siteTyped(typed: string): string {
  try {
    return hostOf(/^[a-z]+:\/\//i.test(typed) ? typed : `https://${typed}`);
  } catch {
    return typed;
  }
}

function searchedFrom(site: string, answer: LookedFor, now: number): Search {
  if (answer.kind === "several") {
    return { kind: "several", site, choices: answer.choices };
  }
  if (answer.kind !== "feed") {
    return { kind: "problem", problem: problemOf(site, answer) };
  }
  const { feed } = answer;
  switch (silenceOf(feed.stories, now)) {
    case "empty":
      return { kind: "problem", problem: emptyFeed(site) };
    case "quiet":
      return {
        kind: "problem",
        problem: stoppedFeed(Math.max(...feed.stories.map((story) => story.publishedAt ?? 0))),
      };
    case null:
      return {
        kind: "found",
        found: { site, feed, name: feed.title ?? site, language: feed.language },
        isChanging: false,
      };
  }
}

function saidOf(search: Search): string | null {
  switch (search.kind) {
    case "typing":
      return null;
    case "looking":
      return lookingAt(search.site);
    case "problem":
      return `${search.problem.title}. ${search.problem.body}`;
    case "several":
      return severalFound(search.site).title;
    case "found":
      return search.isChanging ? null : `${search.found.name}. ${foundAt(search.found.site, search.found.language)}`;
  }
}

/** One look at a time: a new one, the reader's "Stop looking" and closing the sheet each end the last. */
function useSearch(look: Look): {
  search: Search;
  start: (address: string) => void;
  show: (next: Search) => void;
} {
  const [search, setSearch] = useState<Search>({ kind: "typing" });
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);
  const show = (next: Search): void => {
    running.current?.abort();
    running.current = null;
    setSearch(next);
    const said = saidOf(next);
    if (said !== null) {
      AccessibilityInfo.announceForAccessibility(said);
    }
  };
  const start = (address: string): void => {
    const site = siteTyped(address.trim());
    show({ kind: "looking", site });
    const controller = new AbortController();
    running.current = controller;
    look(address, controller.signal).then(
      (answer) => {
        if (!controller.signal.aborted) {
          show(searchedFrom(site, answer, Date.now()));
        }
      },
      (cause: unknown) => {
        console.error("Looking for a site's stories failed", cause);
        if (!controller.signal.aborted) {
          show({ kind: "problem", problem: problemOf(site, { kind: "unusable", reason: String(cause) }) });
        }
      },
    );
  };
  return { search, start, show };
}

/** The field for a site's address, and what came of looking there (spec 017, item 1). */
function SiteField({
  search,
  typed,
  onType,
  start,
  stop,
}: {
  search: Exclude<Search, { kind: "found" }>;
  typed: string;
  onType: (address: string) => void;
  start: (address: string) => void;
  stop: () => void;
}): React.JSX.Element {
  const look = (): void => {
    if (typed.trim() !== "") {
      start(typed);
    }
  };
  return (
    <View style={styles.field}>
      <Type role="byline" tone="muted">
        {addressLabel}
      </Type>
      <EditorField
        label={addressLabel}
        holds="webAddress"
        autoFocus={false}
        value={typed}
        onChangeText={onType}
        onSubmit={look}
      />
      {search.kind === "typing" ? (
        <>
          <Type role="summary" tone="muted">
            {addressHint}
          </Type>
          <TextLink label={lookLabel} role="button" onPress={look} />
        </>
      ) : null}
      {search.kind === "looking" ? (
        <>
          <Type role="summary" tone="muted">
            {lookingAt(search.site)}
          </Type>
          <TextLink label={stopLookingLabel} role="button" onPress={stop} />
        </>
      ) : null}
      {search.kind === "problem" ? (
        <>
          <Type role="headlineBrief">{search.problem.title}</Type>
          <Type role="summary" tone="muted">
            {search.problem.body}
          </Type>
          <TextLink label={lookAgainLabel} role="button" onPress={look} />
        </>
      ) : null}
      {search.kind === "several" ? (
        <>
          <Type role="headlineBrief">{severalFound(search.site).title}</Type>
          <Type role="summary" tone="muted">
            {severalFound(search.site).body}
          </Type>
          {search.choices.map(({ url, title }, index) => (
            <View key={url}>
              {index > 0 ? <Rule /> : null}
              <EditorRow
                title={title ?? hostOf(url)}
                detail={url.replace(/^https:\/\//, "")}
                onPress={() => start(url)}
              />
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
}

/** What the site holds, before anything is added (item 2). */
function FoundSitePage({
  found,
  paper,
  sectionId,
  country,
  onAdd,
  onChange,
  onBack,
}: {
  found: FoundSite;
  paper: Paper;
  sectionId: string;
  country: string | undefined;
  onAdd: () => void;
  onChange: () => void;
  onBack: () => void;
}): React.JSX.Element {
  const { feed, site, name, language } = found;
  const inPaper = paper.sources.find((source) => source.sourceId === feedSourceId(feed.url));
  const isFull = paper.sources.filter((source) => source.feed !== undefined).length >= mostReaderFeeds;
  const sectionName = (id: string | null): string =>
    paper.sections.find((section) => section.id === id)?.name ?? paper.name;
  const refusal =
    inPaper !== undefined ? alreadyIn(sectionName(inPaper.sectionId)) : isFull ? tooMany(mostReaderFeeds) : null;
  return (
    <EditorPage
      key="found"
      back={{ label: backLabel, onPress: onBack }}
      title={name}
      line={foundAt(site, language)}
      testID="found-site"
    >
      <EditorHeading title={newestHeading} />
      {feed.stories.slice(0, storiesShown).map((story, index) => (
        <StoryReading key={story.canonicalUrl} language={language} fromRight={readsFromRight(story.title)}>
          {index > 0 ? <Rule /> : null}
          <Type role="headlineBrief" style={styles.story}>
            {story.title}
          </Type>
        </StoryReading>
      ))}
      <Type role="summary" tone="muted" style={styles.terms}>
        {whoFetches(hostOf(feed.url))}
      </Type>
      {refusal === null ? (
        <>
          <TextLink label={addTo(country ?? sectionName(sectionId))} role="button" onPress={onAdd} />
          <TextLink label={changeLabel} role="button" onPress={onChange} />
        </>
      ) : (
        <Type role="summary">{refusal}</Type>
      )}
    </EditorPage>
  );
}

/** Corrects what the feed says of itself, before it is added. */
function ChangeSitePage({
  found,
  onChange,
  onDone,
}: {
  found: FoundSite;
  onChange: (next: FoundSite) => void;
  onDone: () => void;
}): React.JSX.Element {
  return (
    <EditorPage key="change" back={{ label: doneLabel, onPress: onDone }} title={changeLabel} testID="change-site">
      <View style={styles.field}>
        <Type role="byline" tone="muted">
          {nameLabel}
        </Type>
        <EditorField
          label={nameLabel}
          autoFocus={false}
          value={found.name}
          onChangeText={(name) => onChange({ ...found, name })}
          onSubmit={onDone}
        />
      </View>
      <EditorHeading title={languageLabel} />
      <LanguagePicker chosen={found.language} onChoose={(language) => onChange({ ...found, language })} />
    </EditorPage>
  );
}

function CheckedSources({
  paper,
  sectionId,
  catalogue,
  retry,
  edit,
}: {
  paper: Paper;
  sectionId: string;
  catalogue: CatalogueState;
  retry: () => void;
  edit: (change: PaperEdit) => void;
}): React.JSX.Element | null {
  const sectionName = (id: string | null): string =>
    paper.sections.find((candidate) => candidate.id === id)?.name ?? paper.name;
  switch (catalogue.kind) {
    case "loading":
      return null;
    case "offline":
      return <StateMessage title={catalogueOffline.title} body={catalogueOffline.body} />;
    case "failed":
      return (
        <StateMessage
          title={catalogueFailed.title}
          body={catalogueFailed.body}
          action={{ label: catalogueFailed.action, onPress: retry }}
        />
      );
    case "ready": {
      const sources = Object.entries(catalogue.names).sort(([, a], [, b]) => a.localeCompare(b, "en-GB"));
      return (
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
    }
  }
}

/**
 * The add-a-source sheet: a field for any site the reader knows (spec 017, items 1 and 2), and below it every
 * source we have checked, with where those already in the Paper are (spec 009, decision 6).
 */
export function AddSource({
  paper,
  sectionId,
  country,
  catalogue,
  retry,
  edit = makeEdit,
  look = lookFromPhone,
}: {
  paper: Paper;
  sectionId: string;
  /** The name of a country whose Section takes the site, made with it when it isn't there yet (spec 022, item 10). */
  country?: string;
  catalogue: CatalogueState;
  retry: () => void;
  edit?: (change: PaperEdit) => void;
  look?: Look;
}): React.JSX.Element {
  const { search, start, show } = useSearch(look);
  const [typed, setTyped] = useState("");
  if (search.kind === "found") {
    const { found, isChanging } = search;
    const name = found.name.trim() === "" ? found.site : found.name;
    return isChanging ? (
      <ChangeSitePage
        found={found}
        onChange={(next) => show({ ...search, found: next })}
        onDone={() => show({ kind: "found", found: { ...found, name }, isChanging: false })}
      />
    ) : (
      <FoundSitePage
        found={found}
        paper={paper}
        sectionId={sectionId}
        country={country}
        onAdd={() => {
          const feed = { url: found.feed.url, name, language: found.language };
          if (country === undefined) {
            edit({ kind: "addFeed", sectionId, feed });
            close();
          } else {
            edit({ kind: "addSites", section: country, feeds: [feed] });
            router.dismissTo("/edit");
          }
        }}
        onChange={() => show({ ...search, isChanging: true })}
        onBack={() => show({ kind: "typing" })}
      />
    );
  }
  const section = paper.sections.find((candidate) => candidate.id === sectionId);
  return (
    <EditorPage
      key="add"
      back={{ label: cancelLabel, onPress: close }}
      title={addSourceTitle(country ?? section?.name ?? paper.name)}
      testID="add-source"
    >
      <SiteField search={search} typed={typed} onType={setTyped} start={start} stop={() => show({ kind: "typing" })} />
      {country === undefined ? (
        <>
          <EditorHeading title={checkedHeading} />
          <Type role="summary" tone="muted" style={styles.checkedLine}>
            {addSourceLine}
          </Type>
          <CheckedSources paper={paper} sectionId={sectionId} catalogue={catalogue} retry={retry} edit={edit} />
        </>
      ) : null}
    </EditorPage>
  );
}

export function AddSourceScreen({ sectionId, country }: { sectionId: string; country?: string }): React.JSX.Element {
  const paper = useEditedPaper();
  const { state, retry } = useCatalogue();
  return paper === null ? (
    <NoPaper />
  ) : (
    <AddSource paper={paper} sectionId={sectionId} country={country} catalogue={state} retry={retry} />
  );
}

const styles = StyleSheet.create({
  field: { marginTop: space.l, gap: space.s },
  checkedLine: { marginVertical: space.s },
  story: { paddingVertical: space.m },
  terms: { marginVertical: space.l },
});
