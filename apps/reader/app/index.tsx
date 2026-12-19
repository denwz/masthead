import { Redirect } from "expo-router";

import { EditionScreen } from "../features/edition/EditionScreen";
import { useChosenPaper } from "../features/shelf/ChosenPaper";

export default function HomeRoute(): React.JSX.Element {
  const paper = useChosenPaper();
  if (paper === null) {
    return <Redirect href="/shelf" />;
  }
  // A new Paper starts the Edition screen afresh, with its own saved Edition and source.
  return <EditionScreen key={paper.id} paper={paper} />;
}
