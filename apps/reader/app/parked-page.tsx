import { useLocalSearchParams } from "../features/app-shell/Router";
import { ParkedPageScreen } from "../features/parked/ParkedPageScreen";

export default function ParkedPageRoute(): React.JSX.Element {
  const { page, from } = useLocalSearchParams<{ page: string; from?: string }>();
  return <ParkedPageScreen key={page} page={page} from={from} />;
}
