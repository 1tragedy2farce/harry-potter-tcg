# The Duelling Club

[Play Harry Potter TCG](https://1tragedy2farce.github.io/harry-potter-tcg/)

Play against the computer, practice both sides, or pass one device between two players. Browse 498 cards, track your collection, and build decks. The automated rules support a subset of the catalog.

## Playing and saving

Guest play works without an account. This browser keeps one game per local mode, your collection and decks. Clearing site data removes guest saves. Premium copies are included in the owned total.

When Firebase is enabled, sign in with Google or email and password. Importing guest saves keeps the higher quantity per card and adds missing decks and game slots. Use the profile menu to sync, export, or review conflicts. The app keeps a pending local copy while signed in and retries after reconnecting. Sign out on shared devices. Each account save has a 512 KiB limit.

Choose **Online Duel** to host or join one private room at a time. Send the link or eight-character code to your opponent. Hosts choose unlimited play or self-reported collections. Each deck is checked when its player takes a seat. Games expire 48 hours after creation, join or the last move. Resignation counts as a loss. Expiry does not affect scores. The public leaderboard shows up to 50 generated wizard aliases and their online wins and losses. No real names or emails appear there.

## Development

Run `python3 -m http.server 8000` from this folder to try guest play locally. GitHub Pages publishes the root of `main`. The web client uses the API URL in `cloud.js`. The Worker imports the same catalog and engine as the browser. Deploy compatible changes to the Worker before publishing frontend changes.

In `worker/`, use Node 24 or newer and run `npm ci`, `npm test` and `npm run test:browser`. The browser test requires Chrome. It uses isolated sessions with simulated identities and SQLite in memory. It does not send test moves to production.

## Cloud configuration

* Use a Firebase Spark project with a registered web app. Enable email/password and Google in Authentication, select a support email and authorize `1tragedy2farce.github.io`. Set the project ID in `FIREBASE_PROJECT` in wrangler.jsonc and provision the public web API key with `npx wrangler secret put FIREBASE_API_KEY`. The client receives this Firebase web key from /config. Until both are configured, account and room endpoints fail closed. Never use a service account key here.
* From `worker/`, authenticate Wrangler to the owning Cloudflare account. Apply migrations with `npx wrangler d1 migrations apply harry-potter-tcg --remote` and deploy with `npm run deploy`. The database binding, allowed site origin, rate limit and hourly cleanup schedule are defined in `wrangler.jsonc`. Worker deployments are separate from GitHub Pages.
* Stay on Workers Free and Firebase Spark. When quotas run out, cloud services may be unavailable. No automatic paid upgrade or paid fallback is configured.

Unofficial fan project. Wizards of the Coast published the original game. Card data and scans come from [HPJSON](https://github.com/Tressley/hpjson) and [Accio](https://accio.cards/). The woodland illustration comes from the [Hogwarts Legacy media gallery](https://www.hogwartslegacy.com/en-us/media). See Card credits and individual cards for attribution. All artwork and trademarks belong to their respective owners.
