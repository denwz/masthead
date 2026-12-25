import { useLocalSearchParams } from "../../features/app-shell/Router";
import { ArticleScreen } from "../../features/article/ArticleScreen";

export default function StoryRoute(): React.JSX.Element {
  const { key } = useLocalSearchParams<{ key: string }>();
  // A link to another story while one is open reuses this route with new params; a new key starts the screen afresh.
  return <ArticleScreen key={key} storyKey={key} />;
}
