# 013 — Slowpaper on the web

Status: Building
Milestone: Launch (docs/06-launch-plan.md, item 4)
Design: approved on 24 Dec 2026 (decision 4), in docs/design/013-slowpaper-on-the-web/: the home page, on a phone and a computer, in light and dark, and the error page, which Deniz approved with the first build (#72). They were drawn before the front page picture was chosen, so it is blank there. The privacy, support and terms pages have the same look and are in `apps/site/content`.

## Why

Slowpaper has no public address. Apple requires a [privacy policy link](https://developer.apple.com/help/app-store-connect/reference/app-information/app-privacy/) for every app, also [inside the app](https://developer.apple.com/app-store/review/guidelines/#5.1.1), and a [support page](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) that leads to contact details. Without them there is no App Store release, and the launch plan needs them by the public beta in mid January.

**Who has the problem, and how we know:** Deniz, from Apple's rules. That readers want a home page is a guess. The cheapest check is to ask the first beta readers whether they looked for one, so the home page stays small.

## What to build

Four static pages at slowpaper.app, in English, each with the same short footer:

1. **Home** (`/`): the nameplate, one sentence on what Slowpaper is, what it brings, one real front page as an iPhone and an iPad show it, and the App Store link once there is one. Until then it says that Slowpaper is coming to both.
2. **Privacy** (`/privacy`): what the app and this site send, to whom, and for how long.
3. **Support** (`/support`): the contact address first, then short answers to common questions, and how a publisher can reach us.
4. **Terms** (`/terms`): short. Apple doesn't require it. [Apple's standard licence](https://developer.apple.com/help/app-store-connect/manage-app-information/provide-a-custom-license-agreement/) keeps covering the app; this page covers the stories and the service.

They live in `apps/site` as plain HTML and CSS, without a framework or JavaScript. A small build script puts the shared header and footer around each text, and writes nothing while a text is missing or has a gap in square brackets, a link or picture leads nowhere, or a page holds a script, a style of its own or anything from another host. Colours and typefaces come from `packages/ui`, and the site serves its own fonts. The build also adds a `_headers` file, which stops Cloudflare from asking browsers to report failed page loads to it. Spec 012's About page links to these addresses.

**Look and feel:** a page from the paper. One column, generous margins, ink on newsprint, the night edition in dark mode, and nothing that moves.

## Hosting

List prices, December 2026, without the domain.

| Host | Price | Fits? |
|---|---|---|
| **Cloudflare** (recommended) | [Free, with unlimited requests for static files](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Can also hold the domain and [forward support email](https://developers.cloudflare.com/email-routing/) for free. Needs a new account, with its analytics turned off |
| GitHub Pages | [Free for public repositories](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | No new account, but it isn't meant for running a business, so a paid plan later could force a move |
| Netlify | [Free up to 300 credits a month, then from $9](https://www.netlify.com/pricing/) | The site pauses when the credits run out |
| Vercel | [Pro, $20 a month](https://vercel.com/pricing) | The free plan is [for non-commercial, personal use](https://vercel.com/docs/limits/fair-use-guidelines) |

## Acceptance criteria

- [ ] **Reachable.** Given the four addresses, when opened without signing in, then each answers over HTTPS, and every link on it works.
- [ ] **No tracking.** Given any page, when it loads in a new browser, then it sets no cookie, runs no script and contacts no other host.
- [ ] **True.** Given the App Store build, when its traffic is recorded on an iPhone, then `/privacy` names every kind of server it contacts, and Apple's privacy answers say the same.
- [ ] **Complete.** Given the published pages, then no gap or placeholder is left, and Deniz has approved every word.
- [ ] **Contact.** Given the address on `/support`, when a test email is sent, then it arrives and can be answered.
- [ ] **Readable.** Given a 320 px wide screen, or text at 200%, then nothing is cut off or scrolls sideways. Contrast meets WCAG 2.2 AA in light and dark, and a screen reader meets the headings in order.

## States

Only one applies to static pages, **error**: an unknown address shows a page in the paper's voice with a link home.

## Out of scope

The web reader, shared papers and clippings, a newsletter or waiting list, a blog, a contact form, other languages, and any change to the app or to what it sends.

## How we'll know it worked

Apple accepts the links in Beta App Review without a question about them. Then ask five beta readers to read `/privacy` and say what leaves their phone. If they can't, rewrite it.

## Tenet check

No engagement data, notification, badge or infinite surface, and the app doesn't change, so neither the first story nor its speed does. Private by design (tenet 9): no analytics, but the host still sees each visitor's IP address, and `/privacy` says so.

## Decisions

1. **Hosting:** Cloudflare's free static hosting. Deniz creates the account. (24 Dec 2026)
2. **Apple's privacy answers:** declare the IP addresses in the storage host's log, instead of "Data Not Collected". The app sends no name or identifier, but the host logs each request's IP address for a few days (ADR 0008), and Apple counts data [kept longer than the request needs](https://developer.apple.com/app-store/app-privacy-details/). (24 Dec 2026)
3. **Terms:** keep the short page. (24 Dec 2026)
4. **Design:** the drawing of the four pages: the app's own colours and typefaces, one column, page numbers and a last line. Deniz still approves every word before anything is published. (24 Dec 2026)
5. **Texts:** Deniz completes and approves them. (24 Dec 2026)
6. **Words:** approved. A later change of meaning goes back to Deniz. (24 Dec 2026)
7. **What the texts promise:** pictures come straight from publishers during the beta, the app uses no cookies and sends none, the app starts in EU countries only, no postal address is shown during the beta, and readers get 30 days' notice before Slowpaper ends. The pictures and the address are decided again before the App Store release. `/privacy` goes online only once that is true of the app people use. iOS can still save the text of Supabase's cookie with its copy of a downloaded paper, and `/privacy` says so. (24 Dec 2026)
8. **The front page picture:** The Morning Brief of 24 December 2026 with some of its sources left out, so that it opens with a NASA story. The picture ends under that story, so every story in it names its source. The app's web version drew it. The artwork is by NASA, ESA and Ralf Crawford (STScI), credited under the picture. [NASA's rules](https://www.nasa.gov/nasa-brand-center/images-and-media/) allow this while nothing suggests that NASA endorses Slowpaper. (24 Dec 2026) Drawn again on 26 Dec 2026 in the look of [spec 016](016-a-warmer-paper.md): The Morning Brief as it is now, with NASA added as a trusted source, printed from the news of 24 December for a reader in New York at 8 in the morning. The story, its credit and the caption are the same. Drawn once more on 28 Dec 2026, from the same news, for the paper colour and the grain of spec 016, step 3.
9. **The morning broadsheet, and what the app does now:** the home page is as wide as the app's paper and shows the front page twice, on an iPhone with three made-up appointments and on an iPad. Both are The Morning Brief of 24 December 2026 after a few edits, printed from that hour's stories with NASA, EFF and GOV.UK as its sources, all of which allow it. Pictures are WebP, a third of the size. The texts now cover parked pages, chosen days, Your day, the weather (spec 021), suggested sites (spec 022) and the back page (spec 023). Not spec 024: whole stories from a publisher's page are only in builds for Deniz's own devices, so `/privacy` gets those words before anyone else has them. Deniz approved the weather's words on 2 January 2027; the others wait for Deniz's yes to this pull request.

## Open questions

None.
