import { useLocalSearchParams } from "expo-router";

import { ArticleScreen } from "../../features/article/ArticleScreen";

export default function StoryRoute(): React.JSX.Element {
  const { key } = useLocalSearchParams<{ key: string }>();
  // The router reuses a prefetched story route for the next story it opens, with new params; a new key starts afresh.
  return <ArticleScreen key={key} storyKey={key} />;
}
