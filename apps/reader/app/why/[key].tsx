import { useLocalSearchParams } from "../../features/app-shell/Router";
import { WhyScreen } from "../../features/why/WhyScreen";

export default function WhyRoute(): React.JSX.Element {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <WhyScreen storyKey={key} />;
}
