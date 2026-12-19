import { useLocalSearchParams } from "expo-router";

import { ArticleScreen } from "../../features/article/ArticleScreen";
import { directionOf } from "../../features/why/WhySpike";

export default function StoryRoute(): React.JSX.Element {
  const { key, d, sample } = useLocalSearchParams<{ key: string; d?: string; sample?: string }>();
  // A link to another story while one is open reuses this route with new params; a new key starts the screen afresh.
  return <ArticleScreen key={key} storyKey={key} direction={directionOf(d)} sample={sample} />;
}
