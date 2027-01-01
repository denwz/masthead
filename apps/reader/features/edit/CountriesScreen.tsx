import type { SiteLists } from "@slowpaper/core";
import { EditorField, EditorHeading, EditorRow, Rule, space, StateMessage, Type } from "@slowpaper/ui";
import { memo, useDeferredValue, useMemo, useState } from "react";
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

const CountryRows = memo(function CountryRows({
  of,
  lists,
}: {
  of: readonly Country[];
  lists: SiteLists["countries"];
}): React.JSX.Element {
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
});

/** What fits on a screen: the rest of 197 countries follows, so that a tap doesn't wait for them (tenet 5). */
const firstRows = 12;

function CountryList({ lists, region }: { lists: SiteLists["countries"]; region: string | null }): React.JSX.Element {
  const [typed, setTyped] = useState("");
  const isFinding = typed.trim() !== "";
  const found = isFinding ? countriesNamed(typed) : [];
  const { own, withList, withoutList } = useMemo(() => {
    const hasList = ({ code }: Country): boolean => (lists[code]?.length ?? 0) > 0;
    const others = countries.filter(({ code }) => code !== region);
    return {
      own: countries.filter(({ code }) => code === region),
      withList: others.filter(hasList),
      withoutList: others.filter((country) => !hasList(country)),
    };
  }, [lists, region]);
  const firstWithoutList = useMemo(() => withoutList.slice(0, firstRows), [withoutList]);
  const shownWithoutList = useDeferredValue(withoutList, firstWithoutList);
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
      ) : null}
      {/* Hidden while finding, not taken away: building it again would hold up the field. */}
      <View style={isFinding ? styles.hidden : undefined}>
        {own.length === 0 ? null : (
          <>
            <EditorHeading title={regionHeading} />
            <CountryRows of={own} lists={lists} />
          </>
        )}
        {withList.length === 0 ? null : (
          <>
            <EditorHeading
              title={own.some(({ code }) => (lists[code]?.length ?? 0) > 0) ? moreWithListHeading : withListHeading}
            />
            <CountryRows of={withList} lists={lists} />
          </>
        )}
        <EditorHeading title={noListHeading} />
        <Type role="summary" tone="muted" style={styles.line}>
          {noListLine}
        </Type>
        <CountryRows of={shownWithoutList} lists={lists} />
      </View>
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
  hidden: { display: "none" },
});
