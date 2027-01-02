import { useLocalSearchParams } from "../../../features/app-shell/Router";
import { CountryScreen } from "../../../features/edit/CountryScreen";

export default function CountryRoute(): React.JSX.Element {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <CountryScreen code={code} />;
}
