# 025 — The paper in a browser

Status: Approved by Deniz, 31 Dec 2026: steps 1 and 2, for Deniz's own computer only. Step 3 waits.
Milestone: after "Parked" and "Your day" on the iPhone (spec 021). It doesn't hold up the iPhone beta
Design: "Morning broadsheet", drawn for iPhone, tablet and computer by the thread that owns the look. This spec says what can work, not how it looks

## Why

Slowpaper is read on a phone, but many mornings start at a computer (J2). **Who has it, and how we know:** Deniz, 31 Dec 2026: "Do not forget the other devices too", a tablet and a computer's web browser. That others want it is **a guess**. Cheapest check: Deniz tries it on their own computer as soon as step 1 works, before anything is online. Building doesn't wait for it. Tablets have their page already (spec 019).

**What we tried** on 31 December, with the web build we use for checks, in Chrome:

| | In a browser today |
|---|---|
| Ready-made papers, the editor, the wide page | Work. A 1440-point window gets the iPad's page |
| Sites the reader follows, suggested sites (spec 022) | Mostly blocked: a site must allow other websites to read its feed, and 5 of 21 news feeds do |
| Whole stories (spec 024), titles of parked pages | Same: 2 of 11 story pages allow it. A parked page shows its bare address |
| Keeping the paper | The reader's choices are kept, the printed paper isn't. Each visit prints again, so a story can come back the next day |
| Offline | Nothing opens |
| Your day, weather, a paper ready on time | Not there. A browser can't read the computer's calendar, and a closed browser prints nothing |

A small trial extension, added to the same web build, got an answer from all five sites that we followed, where the website alone got one, and found the title of a parked page. It also fetched all ten story pages that we asked it for. Turning those into clean text wasn't part of the trial.

## The ways

| | What the reader gets | What we learn about the reader | Cost | Work |
|---|---|---|---|---|
| A website alone | Our sources, whole stories where the licence allows, offline | Nothing new: files for everyone | None expected | Small |
| **A website and a browser extension** (recommended) | Also followed and suggested sites, every story, and a button that parks the page you're on | Nothing new: the browser asks the sites itself | A one-time fee of about $5 for Chrome's store | Medium |
| A website with a server part | The same without installing anything | Which sites they follow, what they open and park | Free at first, grows with readers | Medium, and a service to look after |
| The iPad app on a Mac | Probably nearly all of it | Nothing new | None | A test. Only Macs with Apple's own chip, no Windows |

**Why not the server part.** It breaks our promise that we don't know what someone reads. ADR 0010 and ADR 0011 also rest on the reader's own device fetching: our server would copy stories that it may not.

**The iPad app on a Mac** is a bonus for readers with such a Mac, whichever way we choose.

## What to build

1. **A website that keeps your paper.** The reader app at an address of its own, because slowpaper.app promises pages without scripts. It opens on your paper, prints it once a day, keeps it and earlier ones in the browser, and opens offline. Page Down scrolls at once and Escape closes a story. What the browser can't do is named once, where you would look for it, never as a banner.
2. **The Slowpaper button,** an extension for Chrome and Edge first.
   - It fetches followed and suggested sites and opened stories, within the limits of specs 017, 022 and 024. It sends no cookies and answers only our website.
   - **One question from Chrome, for all sites.** After that the button *can* read every site. It *does* read only the feeds the reader follows, the page of a story they open, and the page they park. Asking per site would mean up to nine questions for one morning's paper, and a site whose feed leads to another address would need two. For a store version Deniz chooses again.
   - A click on the button parks the page you're on, with its title and its own one-line summary, read from the open page. The site isn't visited again.
   - Without it the website still works, and says what the button would add.
3. **Take your paper along.** "Use this paper on another device" makes a link that holds your sections, sources and words. They sit after the "#", which browsers don't send to a server. You send it to yourself. Anyone can make such a link, so it shows what is in it and asks before it takes the place of a paper. From then on they are two papers: they can differ by a few stories, and parked pages stay where they were parked.

**Later, each with its own OK:** your day from a calendar address that Google and Outlook give out; weather, from a service that a browser may ask directly; Safari and Firefox; and **one paper on all devices**. That last one needs a shared place. Our proposal is the reader's own iCloud, which we can't look into, instead of accounts with us. Not tried yet.

**A paper on time:** the website prints when you open it, within the five seconds of today. No notification: the phone has that one.

## Acceptance criteria

- [ ] **Kept.** Given a paper printed this morning, when the browser is closed, reopened or offline, then the same paper opens, and tomorrow's repeats none of its stories. Offline, pictures show only where the browser still has them.
- [ ] **Followed.** Given the button and the feeds of `nos.nl`, bianet, NTV, PBS and Cumhuriyet, then all five answer. Without the button, the end of the paper names those that didn't, and why.
- [ ] **Parked.** Given a click on a page, then the next paper prints its title once, and that site gets no extra request.
- [ ] **Private.** Given any choice, then our servers get the same requests as without it, and no site gets a cookie, checked by a test.
- [ ] **Closed to others.** Given another website, or a feed that leads to a home network, then the button fetches nothing.
- [ ] **By keyboard.** Given no mouse, then every story, sheet and link can be reached, seen and closed.
- [ ] **Everywhere the same.** Chrome, Edge, Safari and Firefox open the website, at 400, 1024 and 1440 points, light and dark, and at 200% text.
- [ ] **The phone is unchanged.** `pnpm budget` passes, and the iPhone build holds none of this.

**How we'll know it worked:** Deniz opens the paper on the computer without being asked, and wants to keep it. We count nothing.

## States

Loading, empty, error and offline: as in the app, in the words "this browser". In a private window the paper prints as always and is gone with the window; browsers don't tell us that it is one. Safari may clear a website's data after a week without a visit: the page suggests adding it to the Dock, and the link of item 3 is the spare copy.

## Out of scope

Accounts, a server that fetches for readers, notifications, parking from the phone to the computer, Android, and putting anything online.

## Tenet check

- Engagement used for selection? No. Notification, badge or infinite surface? No. The button never shows a number.
- Delays the first story? No. The button is offered at the end of the paper, not before it.
- Respect the publisher? The same limits as on the phone. Until someone qualified has looked at ADR 0011, whole stories from pages run only on Deniz's own computer.
- **Main risk: Chrome's store.** It [forbids](https://developer.chrome.com/docs/webstore/program-policies/malicious-and-prohibited) getting around paywalls or logins, and helping people to reach copyrighted content without permission. The button sends no cookies, so a site that gives a few free stories a month sees a new visitor each time, and a paywall that a page doesn't mark can be missed (spec 024). We read the rules in full and decide what a store version may show before anything is submitted. If whole stories can't stay, followed sites and parking still do. None of this applies to a copy on Deniz's own computer.
- Performance risk? The first visit downloads about 0.5 MB of program and up to 1.3 MB of typefaces, then the browser keeps them.

## What needs its own yes later

The address and putting it online; the extension store's account and fee; new words in the privacy policy; anything in Apple's account.

## Decisions

- **Ours, for Deniz to change:** one question from Chrome for all sites, because Deniz wants to ask the reader as little as possible.
- **Ours:** a browser can't tell a site that is down from one that lets no other website read it, so the words are the same for both: "this browser couldn't read its stories".
- **Deniz, 31 Dec 2026, by card:** a website and a button, both on Deniz's own computer only. The other choices were the website alone, and a website with a server part of ours.
