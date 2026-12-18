import { useLocalSearchParams } from "expo-router";

import { ArticleScreen } from "../../features/article/ArticleScreen";

export default function StoryRoute(): React.JSX.Element {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <ArticleScreen storyKey={key} />;
}
