# The copy of the game data in the browser

The site downloads the game-data API and its database, opens them in a worker and answers from them. If the copy fails, the page explains what happened and what the visitor can do. See [the design record](architecture.md#game-data-answered-in-the-browser-2026-12-25) and [ddo-data#173](https://github.com/WestonChan/ddo-data/issues/173).

`ddo-data` publishes a description (`latest.json`), the API compiled for browsers and a database trimmed to the tables the API reads. Its `docs/browser-api.md` describes the format. [readableCopy.ts](../src/lib/browserCopy/readableCopy.ts) names the address, format and answer shapes this release reads.

## Who answers a request

[main.tsx](../src/main.tsx) chooses the source for every call to `fetchApiJson`. Until a source is chosen, requests fail locally.

- With `VITE_API_URL` set at build time, the browser asks that API and never starts the copy. Queries wait for a connection. Each request has 30 seconds, including reading the body.
- With it unset, the code to start the copy loads with the page. The copy starts when the fonts settle or at the first request, whichever comes first. The shell can render meanwhile. An open or readable stored copy answers even offline. Neither Vercel nor the development and preview servers forward `/v1/` to an API.
- The worker takes one question at a time. Visible requests go first in order, then prefetches newest first. Each question has 60 one-second ticks. Time in the queue and time while the page is frozen do not count. This is a judgement call. No real phone has been timed.
- A response, including a 500, belongs to that request alone. The usual API error notice and query retry rules apply. The copy follows redirects itself and treats a redirect loop as an unreadable answer.

## When the copy fails

[copyRules.ts](../src/lib/browserCopy/copyRules.ts) assigns each [cause](../src/lib/browserCopy/copyProblems.ts) a second try, a message and a reporting rule. The visitor sees a message only when the copy cannot recover. The site takes the wording and actions from that table wherever it would show an API error.

| What happened | What the site does | What the visitor sees if it still fails |
| --- | --- | --- |
| The description was unreachable or a download stopped | When online, wait two seconds and try past the browser cache. A returning connection starts a new run for these two causes | Check the connection and Retry |
| A file is missing or damaged | Read the description and files past the browser cache immediately | Check the connection and Retry |
| The description is malformed | Read it again past the cache immediately | The game data stopped working. Retry |
| The files would not open | Try the verified files in a fresh worker | The game data stopped working. Retry |
| Opening went silent for 30 seconds, the worker stopped, a call threw or a question used its 60 ticks | Start a fresh worker | The game data stopped working. Retry |
| The browser closed the page twice in a row | Wait for a click, even through reloads | Close other tabs or apps, then **Try again** |
| The format or answers do not match, or the worker script did not load | Wait for a click | The site has been updated. **Reload**, then try later if needed |
| The browser lacks an essential feature | Stop | Update or change browsers |

When the game data stops working, the notice offers **Report a bug** with the hint “If the problem continues, please report a bug.” Once [Sentry](sentry.md#game-data-errors) confirms delivery for this cause on this page, the hint reads “An error report was sent automatically.” A late confirmation changes the hint and removes the report link while keeping Retry in place. The **Game data** line in a bug report says who answered or why nothing could.

**One second try covers the whole run.** [copySource.ts](../src/lib/browserCopy/copySource.ts) normally starts with two attempts on a fresh page. After one unexpected closure the automatic opening already uses the second try. A failed download then shows the message immediately. A retry click, a reconnect after a connection failure or five minutes of a working copy restores the second try. While opening, requests wait on one promise through both attempts and any pause. If a working copy is lost, the worker stops. With a try left the page selects the new source and resets all queries before the old requests reject. If this replacement fails to open, the visitor gets the message immediately. With no try left, shown answers stay and new requests show the error. A click replaces all answers and then runs the caller's retry action. Several clicks during opening share one worker.

A newer stored pair may open on restart. The reset and the check for late answers from the old source keep versions separate. Another tab keeps its own worker and answers. The copy never reloads the page on its own. The existing one-time reload for a missing page view is unchanged.

**Consecutive closures.** The tab marks a running worker in session storage from startup, including the download. After one unexpected closure the next page counts it and starts the copy by itself. After two it waits for **Try again**. That click leaves the count at one, so another immediate closure blocks again. A clean leave, closing while hidden or five minutes of working data clears the count. Hiding and showing the tab preserves the count. A duplicated tab inherits the mark. A running mark counts as one more closure. With session storage refused the site cannot count closures, so a browser that reopens crashed pages itself could repeat the attempt.

## What is kept

Cache Storage holds verified files under `browser-copy`. One record names a pair only after both files have passed SHA-256 verification and been stored. A trial write tests for room for both files and the record before downloading.

**Waiting for another tab.** Tabs share a download lock and broadcast download and storage progress, including downloads to memory. Each update renews the wait. After 20 seconds without progress a waiting tab cancels its lock request and checks for the files itself. Each tab releases the download lock before opening the API.

**Waiting for storage.** Each lock request and each separate cache operation has a 20-second limit. A blocked stored-files lock still allows reads verified against the published hashes. Writes always require the exclusive lock. If no stored pair can be read, the worker can open a verified download in memory. A timeout reports `storage-failed` with the stalled operation and uses no extra attempt. The worker announces an open pair before tidying the record, so the page keeps answering even if cleanup stalls.

| At opening | What happens |
| --- | --- |
| A stored copy | It answers immediately, including offline. The worker checks for an update in the background. A failed check leaves the open data alone |
| Nothing stored | Show progress while something waits for the files. Only downloads intended for storage promise “Your next visit will be faster.” |
| Only one file changed | Download just that file |
| A newer pair will not open but an older one works | Use the second try if available, then fall back to the older pair |
| A first pair will not open | Keep the files for the second try. Only two consecutive opening failures for the same two file hashes set an unproven pair aside. A retry click clears the refusal. Different files can always be tried |
| A previously working pair will not open | Keep its files and try a newer pair if available |
| A stored file is missing or damaged | Download it again |
| A stored file cannot be read | Replace it once and remember the failed read with the pair’s hashes. A working older copy keeps answering without repeated replacement downloads. Opening the pair successfully clears the record |
| Stored files still cannot be read after a new download | With no working copy, open the verified download from memory |
| An update will not fit beside a working copy | Keep answering from the working copy |

**Memory only.** Missing or refused Cache Storage, Web Locks or broadcast channels, and too little room for the files, do not spend the second try. The worker uses the files it has already downloaded or downloads them directly into memory. It releases the download once the stored files read back correctly, and releases each packed file as the API consumes it. The report says “kept only while this page is open”. Each tab holds its own copy and skips background updates. Each new opening reads the description again and may download about 9 MB.

Hashed files for memory use `force-cache`, so the browser can reuse even a stale entry after verification. Private windows and small caches may discard it. Files for storage use `no-store`. A retry that bypasses the cache uses `reload` for both the description and files. A normal description check uses `no-cache`. No real phone has been tested.

## When the API's answers change shape

`latest.json` carries `answer_shapes`, a fingerprint of the documented parameters and answers. The reader checks the top pair, then `earlier_pairs` newest first, and takes the first complete description in a supported format with matching answers. Older descriptions may omit the list. If none fits, the top pair's refusal explains why. A stored pair in an unreadable shape stays unused and the site looks for a readable download.

The site opens a copy only when its fingerprint equals `READABLE_ANSWER_SHAPES`, and `readableCopy.test.ts` recomputes that value from `src/lib/api/openapi/v1.json`. So a change to the served document needs a site release, additive changes included. The session that changes `ddo-data` makes that release and lands it with the data; the rule, and how to tell whether a change needs it, is in [`ddo-data/AGENTS.md`](https://github.com/WestonChan/ddo-data/blob/main/AGENTS.md#landing-with-the-site), under "Landing with the site". In this order:

1. **Prepare this repo, without landing it.** Run `ddo-api` from the `ddo-data` branch and capture from it: `node scripts/capture-api-fixtures.mjs --api http://127.0.0.1:8089`. Read the diff of `openapi/v1.json`, change `types.ts` and the mappers to match, then set `READABLE_ANSWER_SHAPES` to the value the failing test prints. Update the earlier entry in the shared example `src/lib/browserCopy/fixtures/earlierPair.json` to the same fingerprint. The value stands for "someone looked at the types", which no test can check. A draft pull request of this branch shows a red Published Copy run until step 2 is done, because the published copy still has the old shape.
2. **Land `ddo-data`.** Wait for a green dataset build and browser API publish. Check that `latest.json` names this site's shape at the top or in `earlier_pairs`. Landing the site before that leaves first visits with “The site has been updated.” and no data.
3. **Land this repo at once,** then run Published Copy by hand. Between landings the older release can still download its last compatible pair. Publishing retains up to five earlier shapes.

## Bringing the backup back while the server still runs

First confirm that the follower in `ddo-data` has deployed the matching dataset. Follow its `docs/browser-api.md`. Revert this site's changes for [ddo-data#173](https://github.com/WestonChan/ddo-data/issues/173) from newest to oldest, including the address check so it leaves before the address returns. Keep the version moving up. Deploy the resulting site together.

## The daily check

The [Published Copy](../.github/workflows/published-copy.yml) workflow opens the site with the published copy every day, on pull requests that touch this code, and by hand. It refuses every request to the live API. It is not part of CI, so an outage of GitHub Pages cannot turn CI red.

The check runs on Ubuntu in Chromium and Playwright's WebKit. GitHub did not always have a Mac free for WebKit, so the run went red without the WebKit job ever starting. On Linux as on the Mac, Playwright's WebKit is a separate build from Safari.

- **"Visitors keep older data…":** the top pair differs from this release. The daily check looks only at the top pair even if an earlier one works. Do the steps above.
- **Anything else:** the published copy does not work in that browser. Compare with the last green run of "Publish the browser API" in `ddo-data`.

## Working on it

- `npm run dev` normally stores one copy per address, so each new port starts fresh. To start clean, delete the site's storage in the browser's developer tools.
- The ordinary `npm run test:e2e` site selects its test server, which answers `/v1/` from the captures and refuses any address they do not hold.
- `npm run test:e2e:copy` opens the built site with a small stand-in pair ([`e2e/standInPair.ts`](../e2e/standInPair.ts)), and checks that no request goes to `/v1/`.
- `npx playwright test --config playwright.browser-copy.config.ts --project=published-chromium` is the daily check on this machine.
- GitHub Pages wraps every file in gzip on its way, which `fetch` removes. Measure a download against `bytes` in the description, never against `Content-Length`.
