import type { SiteLists } from "@slowpaper/core";
import { EditorField, EditorHeading, EditorRow, Rule, space, StateMessage, Type } from "@slowpaper/ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { router } from "../app-shell/Router";
import { countries, countriesNamed, type Country } from "./Countries";
import {
  countriesLine,
  findCountryLabel,
  listsFailed,
  listsOffline,
  moreWithListHeading,
  newsFromACountry,
  noListHeading,
  noListLine,
  noSuchCountry,
  regionHeading,
  siteCount,
  withListHeading,
} from "./CountryWords";
import { EditorPage, NoPaper } from "./EditorPage";
import { useEditedPaper } from "./EditSession";
import { cancelLabel } from "./EditWords";
import { phoneRegion } from "./PhoneRegion";
import { type SiteListsState, useSiteLists } from "./SiteLists";

function open({ code }: Country): void {
  router.push({ pathname: "/edit/country/[code]", params: { code } });
}

function CountryRows({ of, lists }: { of: readonly Country[]; lists: SiteLists["countries"] }): React.JSX.Element {
  return (
    <View>
      {of.map((country, index) => {
        const sites = lists[country.code]?.length ?? 0;
        return (
          <View key={country.code}>
            {index > 0 ? <Rule /> : null}
            <EditorRow
              title={country.name}
              aside={sites === 0 ? undefined : siteCount(sites)}
              onPress={() => open(country)}
            />
          </View>
        );
      })}
    </View>
  );
}

function CountryList({ lists, region }: { lists: SiteLists["countries"]; region: string | null }): React.JSX.Element {
  const [typed, setTyped] = useState("");
  const isFinding = typed.trim() !== "";
  const found = isFinding ? countriesNamed(typed) : [];
  const hasList = ({ code }: Country): boolean => (lists[code]?.length ?? 0) > 0;
  const own = countries.filter(({ code }) => code === region);
  const others = countries.filter(({ code }) => code !== region);
  const withList = others.filter(hasList);
  const withoutList = others.filter((country) => !hasList(country));
  return (
    <View>
      <View style={styles.field}>
        <Type role="byline" tone="muted">
          {findCountryLabel}
        </Type>
        <EditorField
          label={findCountryLabel}
          autoFocus={false}
          value={typed}
          onChangeText={setTyped}
          onSubmit={() => {
            const [only, ...more] = found;
            if (only !== undefined && more.length === 0) {
              open(only);
            }
          }}
        />
      </View>
      {isFinding ? (
        <View style={styles.line}>
          {found.length === 0 ? (
            <Type role="summary" tone="muted">
              {noSuchCountry}
            </Type>
          ) : (
            <CountryRows of={found} lists={lists} />
          )}
        </View>
      ) : (
        <>
          {own.length === 0 ? null : (
            <>
              <EditorHeading title={regionHeading} />
              <CountryRows of={own} lists={lists} />
            </>
          )}
          {withList.length === 0 ? null : (
            <>
              <EditorHeading title={own.some(hasList) ? moreWithListHeading : withListHeading} />
              <CountryRows of={withList} lists={lists} />
            </>
          )}
          <EditorHeading title={noListHeading} />
          <Type role="summary" tone="muted" style={styles.line}>
            {noListLine}
          </Type>
          <CountryRows of={withoutList} lists={lists} />
        </>
      )}
    </View>
  );
}

/** Every country, the phone's own region first (spec 022, item 1). */
export function Countries({
  state,
  retry,
  region,
}: {
  state: SiteListsState;
  retry: () => void;
  region: string | null;
}): React.JSX.Element {
  return (
    <EditorPage
      back={{ label: cancelLabel, onPress: () => router.back() }}
      title={newsFromACountry}
      line={countriesLine}
      testID="countries"
    >
      {state.kind === "offline" ? <StateMessage title={listsOffline.title} body={listsOffline.body} /> : null}
      {state.kind === "failed" ? (
        <StateMessage
          title={listsFailed.title}
          body={listsFailed.body}
          action={{ label: listsFailed.action, onPress: retry }}
        />
      ) : null}
      {state.kind === "ready" ? <CountryList lists={state.countries} region={region} /> : null}
    </EditorPage>
  );
}

export function CountriesScreen(): React.JSX.Element {
  const paper = useEditedPaper();
  const { state, retry } = useSiteLists();
  const [region] = useState(phoneRegion);
  return paper === null ? <NoPaper /> : <Countries state={state} retry={retry} region={region} />;
}

const styles = StyleSheet.create({
  field: { marginTop: space.l, gap: space.s },
  line: { marginVertical: space.s },
});
