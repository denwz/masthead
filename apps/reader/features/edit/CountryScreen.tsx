import { feedSourceId, mostReaderFeeds, type Paper, type PaperEdit, type SuggestedSite } from "@slowpaper/core";
import {
  EditorHeading,
  EditorRow,
  PrimaryButton,
  Rule,
  space,
  StateMessage,
  TextLink,
  TickRow,
  Type,
} from "@slowpaper/ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { router } from "../app-shell/Router";
import { type Country, countryOf } from "./Countries";
import {
  addAnotherSite,
  addASite,
  addCountry,
  alreadyInSection,
  countryLine,
  listsFailed,
  listsOffline,
  noSuchPlace,
  notReady,
  paperIsFull,
  roomFor,
  sharedLanguage,
  smallHeading,
  smallLine,
  tickASite,
  whatHappens,
} from "./CountryWords";
import { EditorPage, NoPaper } from "./EditorPage";
import { makeEdit, useEditedPaper } from "./EditSession";
import { languageOf } from "./Languages";
import { type SiteListsState, useSiteLists } from "./SiteLists";
import { backLabel } from "./SiteWords";

const back = { label: backLabel, onPress: () => router.back() };

function addSiteTo(country: Country): void {
  router.push({ pathname: "/edit/add-source/[id]", params: { id: country.code, country: country.name } });
}

function Sites({
  sites,
  sectionOf,
  ticked,
  onChange,
}: {
  sites: readonly SuggestedSite[];
  sectionOf: (site: SuggestedSite) => string | undefined;
  ticked: readonly string[];
  onChange: (ticked: string[]) => void;
}): React.JSX.Element {
  const namesLanguage = sharedLanguage(sites) === null;
  const rows = (isSmall: boolean): React.JSX.Element[] =>
    sites
      .filter((site) => site.small === isSmall)
      .map((site, index) => {
        const language = namesLanguage ? languageOf(site.language)?.name : undefined;
        const section = sectionOf(site);
        return (
          <View key={site.url}>
            {index > 0 ? <Rule /> : null}
            {section === undefined ? (
              <TickRow
                title={site.name}
                aside={language}
                detail={site.about}
                ticked={ticked.includes(site.url)}
                onChange={(isTicked) =>
                  onChange(isTicked ? [...ticked, site.url] : ticked.filter((url) => url !== site.url))
                }
              />
            ) : (
              <EditorRow title={site.name} aside={language} detail={alreadyInSection(section)} />
            )}
          </View>
        );
      });
  const small = rows(true);
  return (
    <View style={styles.sites}>
      {rows(false)}
      {small.length === 0 ? null : (
        <>
          <EditorHeading title={smallHeading} />
          <Type role="summary" tone="muted" style={styles.line}>
            {smallLine}
          </Type>
          {small}
        </>
      )}
    </View>
  );
}

/** A country's sites with the ones we ticked, and the button that adds them (spec 022, items 2, 3 and 13). */
function CountrySites({
  country,
  sites,
  paper,
  edit,
}: {
  country: Country;
  sites: readonly SuggestedSite[];
  paper: Paper;
  edit: (change: PaperEdit) => void;
}): React.JSX.Element {
  const sectionOf = ({ url }: SuggestedSite): string | undefined => {
    const inPaper = paper.sources.find(({ sourceId }) => sourceId === feedSourceId(url));
    return inPaper === undefined
      ? undefined
      : (paper.sections.find(({ id }) => id === inPaper.sectionId)?.name ?? paper.name);
  };
  const [ticked, setTicked] = useState<readonly string[]>(() =>
    sites.filter((site) => site.ticked && sectionOf(site) === undefined).map(({ url }) => url),
  );
  const left = mostReaderFeeds - paper.sources.filter(({ feed }) => feed !== undefined).length;
  const add = (): void => {
    edit({
      kind: "addSites",
      section: country.name,
      feeds: sites
        .filter(({ url }) => ticked.includes(url))
        .map(({ url, name, language, publisher }) => ({ url, name, language, suggested: true, publisher })),
    });
    router.dismissTo("/edit");
  };
  return (
    <EditorPage
      back={back}
      title={country.name}
      line={countryLine(
        country,
        sites,
        sites.filter((site) => sectionOf(site) !== undefined).map(({ url }) => url),
      )}
      testID="country"
    >
      <Sites sites={sites} sectionOf={sectionOf} ticked={ticked} onChange={setTicked} />
      <View style={styles.add}>
        {left <= 0 ? (
          <Type role="summary">{paperIsFull(mostReaderFeeds)}</Type>
        ) : ticked.length > left ? (
          <Type role="summary">{roomFor(left, mostReaderFeeds)}</Type>
        ) : (
          <PrimaryButton
            label={ticked.length === 0 ? tickASite : addCountry(country, ticked.length)}
            disabled={ticked.length === 0}
            onPress={add}
          />
        )}
        <Type role="summary" tone="muted">
          {whatHappens(
            country,
            paper.sections.some(({ name }) => name === country.name),
          )}
        </Type>
      </View>
      <TextLink label={addAnotherSite} role="button" onPress={() => addSiteTo(country)} />
    </EditorPage>
  );
}

export function CountryPage({
  country,
  state,
  retry,
  paper,
  edit = makeEdit,
}: {
  country: Country;
  state: SiteListsState;
  retry: () => void;
  paper: Paper;
  edit?: (change: PaperEdit) => void;
}): React.JSX.Element {
  const sites = state.kind === "ready" ? (state.countries[country.code] ?? []) : [];
  if (sites.length > 0) {
    return <CountrySites country={country} sites={sites} paper={paper} edit={edit} />;
  }
  return (
    <EditorPage back={back} title={country.name} testID="country">
      {state.kind === "offline" ? <StateMessage title={listsOffline.title} body={listsOffline.body} /> : null}
      {state.kind === "failed" ? (
        <StateMessage
          title={listsFailed.title}
          body={listsFailed.body}
          action={{ label: listsFailed.action, onPress: retry }}
        />
      ) : null}
      {state.kind === "ready" ? (
        <Type role="summary" style={styles.notReady}>
          {notReady(country)}
        </Type>
      ) : null}
      {state.kind === "loading" ? null : <TextLink label={addASite} role="button" onPress={() => addSiteTo(country)} />}
    </EditorPage>
  );
}

export function CountryScreen({ code }: { code: string }): React.JSX.Element {
  const paper = useEditedPaper();
  const { state, retry } = useSiteLists();
  const country = countryOf(code);
  if (paper === null) {
    return <NoPaper />;
  }
  return country === undefined ? (
    <EditorPage back={back} title={noSuchPlace.title} line={noSuchPlace.body}>
      {null}
    </EditorPage>
  ) : (
    <CountryPage country={country} state={state} retry={retry} paper={paper} />
  );
}

const styles = StyleSheet.create({
  sites: { marginTop: space.m },
  line: { marginVertical: space.s },
  add: { marginTop: space.xl, marginBottom: space.s, gap: space.m },
  notReady: { marginTop: space.l },
});
