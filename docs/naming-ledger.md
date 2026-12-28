# Naming ledger

Status: **Decided, 20 Dec 2026: Slowpaper.** The rename covers the app's name, the bundle ID (`app.slowpaper.reader`), the `slowpaper://` scheme, the EAS slug, the `@slowpaper/*` packages and the docs. No App Store Connect app had been created yet, so the bundle ID could still change. The GitHub repository and the Supabase project keep the name `masthead` for now.

## Why we need a new name

"Masthead" is taken where it matters: **The Masthead: AI News Briefing** is live on the App Store in the News category, and masthead.app and masthead.com are both registered.

## Recommendation

**Slowpaper** is the pick: it says what the product is (a paper) and how it differs from a feed (slow, calm, finite).

- Both stores are clear: no app called Slowpaper or "Slow Paper" on the App Store or Google Play.
- No news product, newsletter or trademark with that name turned up in a web search. The nearest is *Slow News Co*, a different name.
- slowpaper.app, slowpaper.news, slowpaper.co, getslowpaper.com and theslowpaper.com can all be registered.
- Risks: slowpaper.com was registered in March 2025 and serves an empty page, so it may be for sale. "Slow" describes the news, not the app, so it doesn't clash with tenet 5 ("Speed is a feature"), but the copy should keep that clear.

Runners-up: **Penny Paper** (warm, and a nod to the penny press) and **Calmpaper** (states tenet 3 plainly, but sits close to Calm, a meditation brand that guards its trademarks).

## Shortlist

All of these are clear on both stores. ".app" means the bare name on .app is free; ".com" names the best free .com option, since every bare .com was taken.

| Name | Idea | App Store | Google Play | .app | Best free .com | Notes |
|---|---|---|---|---|---|---|
| **Slowpaper** | Slow news, a real paper | Clear | Clear | Free | getslowpaper.com, theslowpaper.com | .news and .co free too. Recommended |
| **Penny Paper** | The penny press: a cheap daily paper for everyone | Clear | Clear | Free | getpennypaper.com | "Penny" may hint at "free" when we price it. A stationery company has a pending trademark for *The Penny Paper Co.* (a different class) |
| **Calmpaper** | Calm by default (tenet 3) | Clear | Clear | Free | (not checked) | calmpaper.com taken. Close to Calm; a trademark check is needed first |
| **Morning Edit** | You edit your morning paper | Clear | Clear | Free | getmorningedit.com | .co and .news free. One letter off NPR's *Morning Edition*. Delivery time is the reader's choice, so it isn't always morning |
| **Morrow Paper** | Tomorrow's paper, delivered | Clear | Clear | Free | (not checked) | "Morrow" on its own is crowded in both stores |
| **Thirtymark** | "-30-" is the mark journalists put at the end of a story: finite by name | Clear | Clear | Free | getthirtymark.com | A great story, but obscure and hard to say. thirtymark.com was registered Sept 2026 |
| **Morningsheet** | The morning's sheet of news | Clear | Clear | Free | getmorningsheet.com | Plain, a little flat |
| **Own Paper** | Your own paper | Clear | One "Own Papers" app | Free | getownpaper.com | Generic, so hard to protect |
| **Coldtype** | Cold type, the era after hot-metal printing | Clear | Clear | Free | getcoldtype.com | Obscure. Also the name of a Python typesetting library |
| **Newsleaf** | A leaf of news | Clear | Clear | Free | getnewsleaf.com | newsleaf.com is a live business called "NewsLeaf" |
| Printday, Fourpage, Sheetfed, Morning Print | Print-shop words | Clear | Clear | Free | (not checked) | Weaker, kept as a reserve |

## Rejected

| Reason | Names |
|---|---|
| A news or RSS app already uses the exact name | Masthead, Your Paper, Newsprint, Newsfold, Dailyfold, Tidings, Gazette, Paperboy, Front Page, Dateline, Broadside |
| Crowded in the stores (many apps with that name) | Colophon, Folio, Kicker, Quire, Galley, Recto, Imprint, Daybook, Inkwell, Foldline, Endpaper, Morrow, Unscroll, Nameplate, Quarto, Octavo, Leaflet, Ninefold, Paperday, Fleuron, Dinkus, Pressmark, Quietpaper |
| The .com and .app are both taken | Standfirst, Daily Edit, Myedition, Stillpaper, Broadsheet |
| Wrong meaning for us | Stop Press (means breaking news, against tenet 3; stoppress.com is a live site), Last Edition (sounds like the paper is closing), Hedcut (tied to the Wall Street Journal), Printers Devil |
| Someone else's trademark | Linotype (Monotype), Penny Press (a puzzle publisher), Editions (*The Guardian Editions*) |

## How this was checked

- **App Store**: the iTunes Search API, US storefront, top 15 results, looking for the name as a whole word. App Store names must be unique, so an exact match rules a name out.
- **Google Play**: Play search, US, top 15 results.
- **Domains**: registry availability through Vercel on 20 Dec 2026. A few .com results were confirmed with `whois`. Prices: .app $9.99 for the first year, then $15/year; .news $17.99, then $31/year.
- **Trademarks**: only a web search. **Before we commit, run a proper search** for the chosen name in USPTO (TESS), EUIPO and UK IPO, classes 9 (software) and 41 (news and publishing). Then register the domains and reserve the app name in App Store Connect and the Play Console the same day.

## Next steps

- [ ] Register slowpaper.app. (Decided: .app only for now. getslowpaper.com and theslowpaper.com were also free on 20 Dec 2026.)
- [ ] App Store Connect: create the app as Slowpaper with the bundle ID `app.slowpaper.reader`. That reserves the name.
- [ ] Play Console: create the app as Slowpaper.
- [ ] Trademark search in USPTO, EUIPO and UK IPO, classes 9 and 41. A web search on 20 Dec 2026 found no Slowpaper mark, only a web-magazine template and a Minecraft server fork with that name on GitHub.

## Store listing

App Store names can be up to 30 characters, so the name carries a short descriptor: **"Slowpaper: Daily Newspaper"** (Deniz, 28 Dec 2026), with a subtitle such as "A calm, finite daily newspaper".
