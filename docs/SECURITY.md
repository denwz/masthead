# Security

What Slowpaper has to protect, what could go wrong, what stops it today, and what is still open. Change this file in the same pull request as a change to any of it. Checked against the code on 24 Dec 2026, and the rules on `main` on 26 Dec 2026. The rows about sites the reader adds: 25 Dec 2026.

## What matters

1. **The reader's trust.** Every phone gets the same Editions, so one bad file reaches every reader.
2. **The keys.** The repository secrets are the database connection, the storage service role key and the Claude token that reviews pull requests. The GitHub token that starts the hourly run is in Supabase Vault.
3. **The reader's privacy.** There are no accounts. A reader's own paper, reading and delivery time stay on the phone. The storage host logs the IP address of each request for a few days (spec 013, decision 2).

## Where outside data comes in

| From | To | Treated as |
|---|---|---|
| Publishers' feeds and pictures | The hourly run | Untrusted |
| Sites the reader adds: their pages and feeds (spec 017) | The app | Untrusted |
| Editions, pools and the shelf in the public bucket | The app | Ours, but checked before use |
| Pull requests, issues and web pages | Claude sessions and `claude-review` | Untrusted text, never instructions |

## Threats

| What could go wrong | What stops it today |
|---|---|
| A feed carries scripts or markup | Titles and excerpts are stored as plain text, without tags. The app shows them as text, never as HTML. |
| A feed carries a harmful link | Only `http` and `https` story links and `https` pictures are kept. A story opens in the in-app browser, outside Slowpaper's own code. |
| A feed is huge, slow or redirects for ever | 15 seconds, 5 MB and 5 redirects per feed. One failing source doesn't stop the run. |
| A site the reader adds carries scripts, harmful links or declarations that grow without end | Its feed is read as text by a small reader that runs nothing and expands no entity a feed declares. Only plain text, public `http` and `https` story links and public `https` pictures are kept. |
| Such a site makes the phone ask something in the reader's home | Only `https` is asked, never a bare number, a name without a dot or a name for home networks, and every redirect is checked before it is followed. A public name that leads to a home address isn't noticed: the answer would need a valid certificate for that name, no cookie is sent, and nothing that comes back leaves the phone. Pictures are covered less well: the picture library follows redirects by itself. In readers' builds iOS 17 and later refuse plain `http` to a bare number. On iOS 16, and for names ending in `.local`, only iOS's own question is left, whether the app may look for devices on the home network. Slowpaper never needs that, so the right answer is no. At worst a device at home gets one request without a cookie, and the answer goes nowhere. |
| Such a site is huge, slow, redirects for ever or is made to be slow to read | 2 MB, 5 redirects and a time limit per request, after which the request is ended. The newest 100 stories, 20 feeds to choose from, and limits on what is read of each story and link. Reading is cut in short pieces, so taps go first. The paper waits five seconds at most, or 15 in the background, and is printed without the site. Tests feed the reader documents of up to 2 MB that are made to hold it up. |
| Such a site follows the reader | It sees the phone's IP address, the time and the app's name and version, and so does any site it leads on to or keeps its pictures at. The phone sends no cookie and not the reader's language. The phone asks once for each new paper, and a second time when the first came to nothing because our own server was late or out of reach. When it first saw each story stays on the phone. iOS may keep an answer and its mark (ETag) and show that mark the next time, by which a site could recognise the phone. |
| Someone writes to the bucket or the database | The bucket is public for reading only; writing needs the service role key. Row-level security is on for every table with no policies, so Supabase's public API reads and writes nothing. |
| A secret lands in this public repository | A hook blocks Claude from writing one, GitHub's push protection refuses the push, secret scanning reports what gets through, and `.gitignore` leaves out `.env` files. A gitleaks scan of the whole history on 24 Dec 2026 found none. |
| A workflow leaks a secret | Only the steps that use a secret get it. Pull requests from forks get none, and are never merged automatically. |
| A dependency turns hostile | The lockfile is frozen in every workflow. A change to a `package.json` or a lockfile waits for Deniz. |
| Text in a feed, page or pull request steers Claude | `claude-review` has no tools and gets the change as marked, untrusted text. The rules it is judged by are read from `main` and wait for Deniz. |
| Bad code reaches `main` | GitHub's "Protect main" ruleset: every change needs a pull request, and `main` can't be force-pushed or deleted, by anyone. Then `check`, `claude-review` and the always-wait list for what merges by itself, and Deniz's yes for the rest (docs/05 §5). That yes is a rule for agents, not a lock: see Open. |

## If a secret leaks

Replace it first and clean up afterwards: a public repository is copied within minutes, so deleting the commit is not enough.

1. Make a new key where the old one came from (Supabase, GitHub or Anthropic) and revoke the old one.
2. Save the new one as the repository secret, or in Vault for `github_dispatch_token` (README, "Delivery").
3. Start the Hourly run by hand and check that it is green.
4. Look for use of the old key: Supabase's logs, and the repository's Actions runs and commits.

## Open

- **GitHub doesn't require `check` to pass.** The merge workflow does, but a merge by Deniz or by an agent can go ahead without it. No approval is required either.
- **GitHub can't tell an agent's merge from Deniz's.** Agents use Deniz's GitHub account, and since 26 Dec 2026 they merge what waits after Deniz's yes to it. GitHub doesn't see that yes. An agent that is mistaken, or steered by text it read, could merge without it, and only the rules in CLAUDE.md and docs/05 §5 stand in the way. A migration merged like that reaches the real database within the hour.
- **Dependabot alerts are off**, so a known weakness in a dependency is not reported.
- **Actions from outside are pinned to a version tag**, not to a commit, and a tag can be moved.
- **The hook knows common shapes of secrets**, not every one. It is a net, not a proof.
