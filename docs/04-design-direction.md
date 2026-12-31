# Design direction (v0.1)

The design is the product. This doc sets direction; the real design work happens in Figma (or code prototypes) before any feature is built.

## 1. Feel

**A quality broadsheet on good paper, in your hand.** Authority without stuffiness. Quiet, confident, tactile. The opposite of a feed: generous margins, real hierarchy, an ending.

Reference points to study (for feel, not to copy): printed broadsheets and their section fronts, long-form reading apps with excellent typography, e-ink readers' calm.

## 2. Typography

- **Masthead**: a blackletter or high-contrast display serif, customizable per Paper (a small curated set, not a font picker). A name with a letter the blackletter lacks, such as ğ or ş, is set whole in the headline serif (spec 016).
- **Headlines**: a high-contrast serif with several optical sizes; tight leading; hierarchy by size and weight, not colour. Only the Front Page's main story and the names of Sections are bold; every other headline is medium (spec 016).
- **Body / standfirst**: a text serif built for screens (e.g. Newsreader, Source Serif 4) at a comfortable 17–19 pt base, ~60–70 characters per line.
- **Utility** (date lines, bylines, section labels, page numbers): small caps or a restrained grotesque, letterspaced.
- Dynamic Type supported fully; layouts reflow rather than truncate.
- Decided in the M0 spike: **ragged-right text, no justification and no drop caps** (iOS gives React Native no hyphenation control). Display type has scaling limits per role; multi-column rows collapse to one column at large text sizes. See docs/spikes/000-results.md.

## 3. Colour

- **Day edition**: paper between cream and grey, brown-black ink, and one green accent used for labels, links and the active state only (spec 016).
- **Night edition** (dark mode): warm charcoal paper, ivory ink and a lighter green. Not pure black/white.
- **Grain**: the paper has a very light, still grain, a tile of its own for day and night. The editor and the sheets have none (spec 016).
- Images: subtle, optional "print" treatment (slight desaturation, no gimmicky halftone by default).
- **Drawings**: small ink drawings with one amber tone, which no text uses: one for each Section, a sun or moon by the opening line, a moon and a calendar in "The day in small", and a cup at the end. They never stand beside a story (spec 016).
- Contrast: WCAG 2.2 AA minimum for all text, tested for every text tone in both editions.

## 4. Layout

- **iPhone**: composed like a paper: the Front Page and each Section open with a main story as wide as the page, and the others run below it in two columns that end together, with rules between them. A story with a very long word, or one that would leave a hole, goes across. Very narrow phones and large text get one column, with a small picture beside the text and a long Section's last stories "In brief". A Section without stories has no page. The Front Page opens with one line that says what the paper holds, and ends with "The day in small" in a double frame (spec 016).
- **Wide windows**: from 600 points, on an iPad, an unfolded iPhone, an iPhone on its side or in a browser, the paper is one broadsheet page of up to 1,440 points in three to five columns, or two where it is narrow. The main story spans two columns, with the next best beside it and others under it, and no line is longer than a reading line. The nameplate stands between the sun and the moon, the opening line in the row of the date, and "In this edition" beside "The day in small" (spec 019).
- **Web**: the same page as on an iPad at desktop widths; the shared-paper and clipping pages must look stunning since they are our acquisition surface.
- A **layout engine** picks story templates (lead, secondary, brief, picture story) based on what each story has (image? long standfirst?). Deterministic, so the same edition always looks the same.

## 5. Motion and haptics

- Motion has a purpose: page settle on swipe, story expanding into article view (shared element), clipping "snips" out.
- Durations short (150–250 ms), physics-based springs, no bounce theatre.
- Light haptics on: clipping, following a story, reaching the end of the edition.
- Reduced Motion respected everywhere.

## 6. Signature moments (where delight lives)

1. **The first open**: one question and "Print my paper" (spec 021, step 6). One tap away, Starter Papers on a shelf, each a tiny live front page. Tap one, it unfolds into the full edition.
2. **Your masthead**: naming your paper and seeing it set in type with today's date.
3. **The end of the edition**: a printed colophon: "That's the paper for Saturday, 5 December. Next edition 07:00." Calm closure.
4. **The clipping**: a press-cutout image that people want to share.
5. **Letters to the Editor**: feedback that feels like writing to a newspaper, and "Corrections & Amendments" that answer back.

## 7. Voice

Plain, warm, a bit wry, like a good editor. Never chirpy, never guilt-tripping. Examples:
- Empty sections: "Nothing today for Sport or Culture."
- Offline: "You're offline. Today's paper is already here."
- Error: "The presses jammed. Try again?"

## 8. Design process

1. Moodboard + 3 contrasting visual directions → pick one.
2. Type and colour tokens defined in `packages/ui/tokens` (single source of truth for code and design).
3. Hi-fi designs for M1 screens: Pick your paper, Front page, Section, Article view, End of edition, Letters.
4. **Coded prototype on device** of front page + scroll + article transition before building features. Typography must be judged on a real phone, not a desktop canvas.
5. Every screen spec includes: states (loading, empty, error, offline), Dynamic Type sizes, dark mode, VoiceOver order.
