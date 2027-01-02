# The copy of the game data in the browser

The site downloads the game-data API and its database, keeps them in the browser and answers from them. If the copy fails, the page explains what happened and what the visitor can do. See [the design record](architecture.md#game-data-answered-in-the-browser-2026-12-25) and [ddo-data#173](https://github.com/WestonChan/ddo-data/issues/173).

`ddo-data` publishes a description (`latest.json`), the API compiled for browsers and a database trimmed to the tables the API reads. Its `docs/browser-api.md` describes the format. [readableCopy.ts](../src/lib/browserCopy/readableCopy.ts) names the address, format and answer shapes this release reads.

## Who answers a request

[main.tsx](../src/main.tsx) chooses the source for every call to `fetchApiJson`. Until a source is chosen, requests fail locally.

- With `VITE_API_URL` set at build time, the browser asks that API and never starts the copy. Queries wait for a connection. Each request has 30 seconds, including reading the body.
- With it unset, the copy starts when the fonts settle or at the first request, whichever comes first. The shell can render meanwhile. The copy answers even offline. Neither Vercel nor the development and preview servers forward `/v1/` to an API.
- The worker takes one question at a time. Visible requests go first in order, then prefetches newest first. Each question has 60 one-second ticks. Time in the queue and time while the page is frozen do not count. This is a judgement call. No real phone has been timed.
- A response, including a 500, belongs to that request alone. The usual API error notice and query retry rules apply. The copy follows redirects itself and treats a redirect loop as an unreadable answer.

## When the copy fails

[copyNotices.ts](../src/lib/browserCopy/copyNotices.ts) assigns a message and actions to every cause in [copyProblems.ts](../src/lib/browserCopy/copyProblems.ts). `ApiErrorNotice` shows that message in place of the caller's heading.

| Cause | What the visitor can do |
| --- | --- |
| Unsupported browser | Update or change browsers |
| Storage refused or full | Allow storage or free space, then Retry |
| Copy unreachable, interrupted or damaged download, missing file | Check the connection and Retry |
| Site code or worker script did not load | Check the connection and Reload |
| Page closed by the browser | Close other tabs or apps, then choose **Open the game data again** |
| Unknown format or different answer shapes | Reload, then try later if the page and data still disagree |
| Malformed description, failed or slow opening, stopped worker, failed or slow call | Retry or Report a bug |

**A closed page needs a click.** While opening or using the copy in a visible tab, the page keeps a mark in session storage. Hiding the page, leaving normally or stopping the worker clears it. If the browser closes the page without notice, the next opening sees that mark and starts no worker. It stays through reloads and reconnects until the visitor clicks. A duplicated tab may inherit the mark too.

**A lost copy gets one automatic restart per page load.** Loss means the worker stopped, a call threw or a question used all 60 ticks. On the second loss, answers already shown stay and requests show the notice. A click starts the copy again without renewing that automatic restart. A returning connection separately retries only `copy-unreachable` and `download-stopped`. Queries never retry a copy failure themselves.

[copySource.ts](../src/lib/browserCopy/copySource.ts) coordinates restarts. The failed worker stops, the page selects the next source and resets all queries immediately. Requests join the same opening, including the caller's retry after a click. A late body from the previous source is refused. The new worker may open a newer stored pair, so the reset keeps two versions off the same page. Other tabs keep their own worker and answers. A click also clears the record of downloads that failed to open. Reload is a visitor action. The existing one-time reload for a missing site chunk is unchanged.

The **Game data** line in bug reports says who answered or why nothing could. Sentry tags events with `game_data_from` and reports failures even on automatic restart, except for connection and code download problems. Reports strip query strings from copy failure details.

## What is kept

Both files are in Cache Storage under `browser-copy`, with one record that names them. A file is stored only after its SHA-256 matched the description, and only the record makes files a copy, so a download that stops half-way leaves nothing that could be used. Before a download the worker stores random bytes of the same size and deletes them, so a browser without the room downloads nothing, and gets the copy on the first visit that has it. No storage estimate is read, because browsers report them wrongly.

| At opening | What happens |
| --- | --- |
| A stored copy | It answers. `latest.json` is read once in the background, and anything newer is downloaded beside it and used from the next opening |
| Nothing stored | The files are downloaded, with a line above the page while something waits for them |
| Only one file changed | Only that file is downloaded |
| A newer copy that does not open | The older one answers, and those files are set aside until a click clears the refusal |
| A copy that opened before and now does not | Its files stay and are tried again next time. This time a newer published copy is used if there is one, otherwise the page shows the problem |
| Too little room | The stored copy goes on answering; without one, the page asks the visitor to free space |
| A missing or altered stored file | It is downloaded again |
| A stored file that cannot be read | Its files stay. They are downloaded again once; when that is not possible or does not help, the page shows the problem and the next visit tries again |
| No connection | The stored copy answers |

Safari deletes what a site stored after about seven days without a visit. That is the "nothing stored" case.

## When the API's answers change shape

`latest.json` carries `answer_shapes`, a fingerprint of the documented parameters and answers. The reader checks the top pair, then `earlier_pairs` newest first, and takes the first complete description in a supported format with matching answers. Older descriptions may omit the list. If none fits, the top pair's refusal explains why. A stored pair in an unreadable shape stays unused and the site looks for a readable download.

The site opens a copy only when its fingerprint equals `READABLE_ANSWER_SHAPES`, and `readableCopy.test.ts` recomputes that value from `src/lib/api/openapi/v1.json`. So a change to the served document needs a site release, additive changes included. The session that changes `ddo-data` makes that release and lands it with the data; the rule, and how to tell whether a change needs it, is in [`ddo-data/AGENTS.md`](https://github.com/WestonChan/ddo-data/blob/main/AGENTS.md#landing-with-the-site), under "Landing with the site". In this order:

1. **Prepare this repo, without landing it.** Run `ddo-api` from the `ddo-data` branch and capture from it: `node scripts/capture-api-fixtures.mjs --api http://127.0.0.1:8089`. Read the diff of `openapi/v1.json`, change `types.ts` and the mappers to match, then set `READABLE_ANSWER_SHAPES` to the value the failing test prints. Update the earlier entry in the shared example `src/lib/browserCopy/fixtures/earlierPair.json` to the same fingerprint. The value stands for "someone looked at the types", which no test can check. A draft pull request of this branch shows a red Published Copy run until step 2 is done, because the published copy still has the old shape.
2. **Land `ddo-data`.** Wait for a green dataset build and browser API publish. Check that `latest.json` names this site's shape at the top or in `earlier_pairs`. Landing the site before that leaves first visits with “This page and the published game data do not match.” and no data.
3. **Land this repo at once,** then run Published Copy by hand. Between landings the older release can still download its last compatible pair. Publishing retains up to five earlier shapes.

## Bringing the backup back while the server still runs

First confirm that the follower in `ddo-data` has deployed the matching dataset. Follow its `docs/browser-api.md`. Revert this site's changes for [ddo-data#173](https://github.com/WestonChan/ddo-data/issues/173) from newest to oldest, including the address check so it leaves before the address returns. Keep the version moving up. Deploy the resulting site together.

## The daily check

The [Published Copy](../.github/workflows/published-copy.yml) workflow opens the site with the really published copy every day, on pull requests that touch this code, and by hand. It refuses every request to the live API. It is not part of CI, so an outage of GitHub Pages cannot turn CI red.

The check runs on Ubuntu in Chromium and Playwright's WebKit. GitHub did not always have a Mac free for WebKit, so the run went red without the WebKit job ever starting. On Linux as on the Mac, Playwright's WebKit is a separate build from Safari.

- **"Visitors keep older data…":** the top pair differs from this release. The daily check looks only at the top pair even if an earlier one works. Do the steps above.
- **Anything else:** the published copy does not work in that browser. Compare with the last green run of "Publish the browser API" in `ddo-data`.

## Working on it

- `npm run dev` downloads the copy once per address, about 9 MB, so once for each new port. To start clean, delete the site's storage in the browser's developer tools.
- The ordinary `npm run test:e2e` site selects its test server, which answers `/v1/` from the captures and refuses any address they do not hold.
- `npm run test:e2e:copy` opens the built site with a small stand-in pair ([`e2e/standInPair.ts`](../e2e/standInPair.ts)), and checks that no request goes to `/v1/`.
- `npx playwright test --config playwright.browser-copy.config.ts --project=published-chromium` is the daily check on this machine.
- GitHub Pages wraps every file in gzip on its way, which `fetch` removes. Measure a download against `bytes` in the description, never against `Content-Length`.
