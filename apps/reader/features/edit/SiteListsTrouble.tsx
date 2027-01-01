import { StateMessage } from "@slowpaper/ui";

import { listsFailed, listsOffline, tryAgain } from "./CountryWords";
import type { SiteListsState } from "./SiteLists";

/** Why the lists of sites aren't on the page, when they aren't. */
export function SiteListsTrouble({
  state: { kind },
  retry,
}: {
  state: SiteListsState;
  retry: () => void;
}): React.JSX.Element | null {
  if (kind !== "offline" && kind !== "failed") {
    return null;
  }
  const { title, body } = kind === "offline" ? listsOffline : listsFailed;
  return <StateMessage title={title} body={body} action={{ label: tryAgain, onPress: retry }} />;
}
