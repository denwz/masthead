import { mostReaderFeeds, type Paper, type SuggestedSite } from "@slowpaper/core";
import { EditorField, EditorHeading, EditorRow, PrimaryButton, Rule, space, StateMessage, TextLink, TickRow, Type } from "@slowpaper/ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { EditorPage } from "./EditorPage";
import { backLabel } from "./SiteWords";
import { cancelLabel } from "./EditWords";
import { languageOf } from "./Languages";

export type Country = { code: string; name: string };
type Lists = Record<string, readonly SuggestedSite[]>;

const inText = (name: string): string => (/^(Netherlands|United|Philippines|Bahamas|Gambia|Maldives)/.test(name) ? `the ${name}` : name);
const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const inWords = (count: number): string => words[count] ?? `${count}`;
const capital = (text: string): string => `${text[0]?.toUpperCase()}${text.slice(1)}`;
const sites = (count: number): string => `${count} ${count === 1 ? "site" : "sites"}`;
const bare = (text: string): string => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();

export function Countries({ countries, lists, first, typed: start = "", state = "ready" }: { countries: readonly Country[]; lists: Lists; first: string; typed?: string; state?: "ready" | "failed" }): React.JSX.Element {
  const [typed, setTyped] = useState(start);
  const found = countries.filter(({ name }) => ` ${bare(name)}`.includes(` ${bare(typed)}`));
  const row = ({ code, name }: Country, index: number): React.JSX.Element => (
    <View key={code}>
      {index > 0 ? <Rule /> : null}
      <EditorRow title={name} aside={lists[code] === undefined ? undefined : sites(lists[code].length)} onPress={() => undefined} />
    </View>
  );
  const own = countries.filter(({ code }) => code === first);
  const ready = countries.filter(({ code }) => code !== first && lists[code] !== undefined);
  const rest = countries.filter(({ code }) => code !== first && lists[code] === undefined);
  return (
    <EditorPage back={{ label: cancelLabel, onPress: () => undefined }} title="News from a country" line="Choose one, and see the news sites we suggest. You can add more countries later.">
      {state === "failed" ? (
        <StateMessage title="The list of sites didn’t arrive" body="Try again in a moment, or add a site you know." action={{ label: "Try again", onPress: () => undefined }} />
      ) : (
        <>
          <View style={styles.field}>
            <Type role="byline" tone="muted">Find a country</Type>
            <EditorField label="Find a country" autoFocus={false} value={typed} onChangeText={setTyped} onSubmit={() => undefined} />
          </View>
          {typed.trim() === "" ? (
            <>
              <EditorHeading title="Your phone’s region" />
              {own.map(row)}
              <EditorHeading title="More with a list" />
              {ready.map(row)}
              <EditorHeading title="No list yet" />
              <Type role="summary" tone="muted" style={styles.line}>We’re still making these. You can add a site you know.</Type>
              {rest.map(row)}
            </>
          ) : found.length === 0 ? (
            <Type role="summary" tone="muted" style={styles.line}>No country by that name.</Type>
          ) : (
            <View style={styles.line}>{found.map(row)}</View>
          )}
        </>
      )}
    </EditorPage>
  );
}

function SiteRow({ site, showLanguage, ticked, inSection, onChange }: { site: SuggestedSite; showLanguage: boolean; ticked: boolean; inSection: string | undefined; onChange: (ticked: boolean) => void }): React.JSX.Element {
  const language = showLanguage ? languageOf(site.language)?.name : undefined;
  return inSection === undefined ? (
    <TickRow title={site.name} aside={language} detail={site.about} ticked={ticked} onChange={onChange} />
  ) : (
    <View style={styles.there}><EditorRow title={site.name} aside={language} detail={`Already in your ${inSection} section`} /></View>
  );
}

export function CountryPage({ country, list, paper }: { country: Country; list: readonly SuggestedSite[] | undefined; paper: Paper }): React.JSX.Element {
  const inSection = (site: SuggestedSite): string | undefined => {
    const source = paper.sources.find(({ feed }) => feed?.url === site.url);
    return source === undefined ? undefined : paper.sections.find(({ id }) => id === source.sectionId)?.name;
  };
  const [ticked, setTicked] = useState<readonly string[]>(() => (list ?? []).filter((site) => site.ticked && inSection(site) === undefined).map(({ url }) => url));
  const back = { label: backLabel, onPress: () => undefined };
  if (list === undefined) {
    return (
      <EditorPage back={back} title={country.name}>
        <Type role="summary" style={styles.field}>{`Our list for ${inText(country.name)} isn’t ready yet. You can add a site you know.`}</Type>
        <TextLink label="Add a site" role="button" onPress={() => undefined} />
      </EditorPage>
    );
  }
  const first = list.filter((site) => site.ticked).length;
  const languages = new Set(list.map(({ language }) => language));
  const [only] = languages;
  const used = paper.sources.filter(({ feed }) => feed !== undefined).length;
  const isFull = used >= mostReaderFeeds;
  const rows = (small: boolean): React.JSX.Element[] =>
    list.filter((site) => site.small === small).map((site, index) => (
      <View key={site.url}>
        {index > 0 ? <Rule /> : null}
        <SiteRow site={site} showLanguage={languages.size > 1} inSection={inSection(site)} ticked={ticked.includes(site.url)} onChange={(on) => setTicked(on ? [...ticked, site.url] : ticked.filter((url) => url !== site.url))} />
      </View>
    ));
  const small = rows(true);
  const language = languages.size === 1 ? languageOf(only ?? null)?.name : undefined;
  const main = list.filter((site) => !site.small).length;
  const isShort = main < 5 || new Set(list.map(({ publisher }) => publisher)).size < 3;
  const found = isShort ? `We found ${inWords(main)} sites for ${inText(country.name)}${language === undefined ? "" : `, all in ${language}`}. ` : language === undefined ? "" : `All in ${language}. `;
  const introduction = `${found}${list.some((site) => inSection(site) !== undefined) ? "We ticked what you don’t have yet." : first === main ? `All ${inWords(main)} are ticked.` : `We ticked ${first === 1 ? "one that brings" : `${inWords(first)} that bring`} broad national news.`} Change it as you like.`;
  return (
    <EditorPage back={back} title={country.name} line={introduction}>
      <View style={styles.list}>{rows(false)}</View>
      {small.length === 0 ? null : (
        <>
          <EditorHeading title="Small and independent" />
          <Type role="summary" tone="muted" style={styles.line}>From small newsrooms. Some days they have nothing new.</Type>
          {small}
        </>
      )}
      <View style={styles.add}>
        {isFull ? (
          <Type role="summary">{`Your paper has ${mostReaderFeeds} sites, as many as it can hold. Remove one first.`}</Type>
        ) : (
          <PrimaryButton label={ticked.length === 0 ? "Tick a site to add" : `Add ${inText(country.name)}, ${sites(ticked.length)}`} disabled={ticked.length === 0} onPress={() => undefined} />
        )}
        <Type role="summary" tone="muted">{`${capital(inText(country.name))} becomes a section of your paper. Your phone fetches these straight from the sites. Most of these publishers haven’t agreed to be in Slowpaper.`}</Type>
      </View>
      <TextLink label="Add another site you know" role="button" onPress={() => undefined} />
    </EditorPage>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: space.l, gap: space.s },
  line: { marginVertical: space.s },
  list: { marginTop: space.m },
  there: { paddingLeft: 34 },
  add: { marginTop: space.xl, marginBottom: space.s, gap: space.m },
});
