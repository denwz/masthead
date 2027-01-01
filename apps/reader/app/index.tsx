import { EditionScreen } from "../features/edition/EditionScreen";
import { FirstPaperScreen } from "../features/first-paper/FirstPaperScreen";
import { useChosenPaper } from "../features/shelf/ChosenPaper";

export default function HomeRoute(): React.JSX.Element {
  const paper = useChosenPaper();
  if (paper === null) {
    // Drawn here, not on a screen of its own, so a first launch has nothing to slide in (spec 012, item 5).
    return <FirstPaperScreen />;
  }
  // A new Paper starts the Edition screen afresh, with its own saved Edition and source.
  return <EditionScreen key={paper.id} paper={paper} />;
}
