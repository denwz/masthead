import { editPaper, findStarterPaper, ownPaperFrom, type Paper, type PaperEdit, type SuggestedSite } from "@slowpaper/core";
import { useLocalSearchParams } from "../features/app-shell/Router";
import { WhyLedger } from "@slowpaper/ui";
import { EditorPage } from "../features/edit/EditorPage";
import drawing from "../features/edit/drawing.json";
import { knownNames } from "../features/edit/Catalogue";
import { Countries, CountryPage } from "../features/edit/CountryScreens";
import { PaperEditor } from "../features/edit/PaperEditorScreen";

const lists = drawing.lists as Record<string, SuggestedSite[]>;
const start = ownPaperFrom(findStarterPaper("morning-brief")!);
const after = (...edits: PaperEdit[]): Paper => edits.reduce((paper, edit) => editPaper(paper, edit), start);
const feed = (site: SuggestedSite, sectionId: string): PaperEdit => ({ kind: "addFeed", sectionId, feed: { url: site.url, name: site.name, language: site.language } });

export default function Draw(): React.JSX.Element {
  const { page, code = "TR", typed } = useLocalSearchParams<{ page: string; code: string; typed: string }>();
  const country = drawing.countries.find((one) => one.code === code)!;
  const ticked = (lists[code] ?? []).filter((site) => site.ticked);
  const withSection = after({ kind: "addSection", name: country.name });
  const added = ticked.reduce((paper, site) => editPaper(paper, feed(site, withSection.sections.at(-1)!.id)), withSection);
  switch (page) {
    case "editor": return <PaperEditor paper={start} names={knownNames(start)} />;
    case "added": return <PaperEditor paper={added} names={knownNames(added)} />;
    case "countries": return <Countries countries={drawing.countries} lists={lists} first="NL" typed={typed} />;
    case "why": return (
      <EditorPage back={{ label: "Close", onPress: () => undefined }} title="">
        <WhyLedger heading="Why is this here?" headline="Parliament votes for the new budget after a night of debate" closing="Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares." lines={[
          { label: "Section", text: "In Turkey, because your Turkey section takes stories from NTV." },
          { label: "Added by you", text: "You ticked NTV on our list for Turkey." },
          { label: "Place", text: "It leads the front page, because more publishers in your paper have this than any other story. Not because its score is highest." },
          { label: "Reported by", text: "Three publishers in your paper have this: NTV, BBC Türkçe and bianet. This is the newest report." },
          { label: "Published", text: "06:12. Newer stories count for more: a story’s weight halves every 12 hours." },
        ]} />
      </EditorPage>
    );
    case "failed": return <Countries countries={drawing.countries} lists={lists} first="NL" state="failed" />;
    case "there": {
      const paper = after({ kind: "addSection", name: "Morning" }, feed(ticked[0]!, "morning"));
      return <CountryPage country={country} list={lists[code]} paper={paper} />;
    }
    case "full": {
      const many = Array.from({ length: 20 }, (_, n): PaperEdit => ({ kind: "addFeed", sectionId: start.sections[0]!.id, feed: { url: `https://site${n}.example/rss`, name: `Site ${n}`, language: null } }));
      return <CountryPage country={country} list={lists[code]} paper={after(...many)} />;
    }
    default: return <CountryPage country={country} list={lists[code]} paper={start} />;
  }
}
