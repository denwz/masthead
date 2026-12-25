import { Redirect, useLocalSearchParams } from "../features/app-shell/Router";
import { ShelfScreen } from "../features/shelf/ShelfScreen";

/** The shelf opened from the end of an Edition. On a first launch the home route shows it instead. */
export default function ShelfRoute(): React.JSX.Element {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return from === "edition" ? <ShelfScreen fromEdition /> : <Redirect href="/" />;
}
