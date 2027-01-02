import { space, StateMessage, Type } from "@slowpaper/ui";
import { StyleSheet } from "react-native";

import { listsFailed, listsLoading, listsOffline, tryAgain } from "./CountryWords";
import type { SiteListsState } from "./SiteLists";

/** What stands on the page while the lists of sites are on their way, or when they didn't come. */
export function SiteListsNotice({
  state: { kind },
  retry,
}: {
  state: SiteListsState;
  retry: () => void;
}): React.JSX.Element | null {
  if (kind === "ready") {
    return null;
  }
  if (kind === "loading") {
    return (
      <Type role="summary" tone="muted" style={styles.loading}>
        {listsLoading}
      </Type>
    );
  }
  const { title, body } = kind === "offline" ? listsOffline : listsFailed;
  return <StateMessage title={title} body={body} action={{ label: tryAgain, onPress: retry }} />;
}

const styles = StyleSheet.create({ loading: { marginTop: space.l } });
