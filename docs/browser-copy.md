# The copy of the game data in the browser

The site downloads the game-data API and its database once, keeps both in the browser, and answers its own requests from them. The live API answers only when that cannot work. Built in [ddo-tools#92](https://github.com/WestonChan/ddo-tools/issues/92), 2026-12-25; the reasons are in [architecture.md](architecture.md), under "Game data answered in the browser".

`ddo-data` publishes the copy after every deploy: a small `latest.json`, the API compiled for browsers, and the database without the tables the API never reads. Its `docs/browser-api.md` has the format. The address and what this site can read are in [`src/lib/browserCopy/readableCopy.ts`](../src/lib/browserCopy/readableCopy.ts).

## Who answers a request

Every request for game data goes through `fetchApiJson`, which asks the one `AnswerSource` chosen in [`src/main.tsx`](../src/main.tsx). A query does not know who answers, and lint refuses `fetch` and `XMLHttpRequest` anywhere else in `src/`, except where [`publishedPair.ts`](../src/lib/browserCopy/publishedPair.ts) downloads the copy.

- **`VITE_API_URL` is set:** that API, always. The copy never starts.
- **Otherwise:** the copy, in production and under `npm run dev`. It starts once the fonts have settled, or at the first request, whichever comes first. The page is drawn without waiting for it.
- **The copy cannot open, or fails later:** the server, for the rest of that opening of the site. An answer of 500 or above counts as a failure; a 4xx is an answer. The answers already shown are asked again, so two versions never mix. The next opening tries the copy again.

Errors and retries follow the same rules whoever answers: `fetchApiJson` turns an answer into an error, and the query client decides what is tried again. Redirects are followed by whoever answers, by the browser for the server and by `copyAnswers.ts` for the copy.

While the server answers, a request made offline waits for the connection, and one that failed is asked again when it returns (`CopyQueryClient` sets this per query). The copy is asked whether there is a connection or not.

The copy answers one request at a time. Those for what is on screen go first, in order; prefetches follow, newest first.

## What is kept

Both files are in Cache Storage under `browser-copy`, with one record that names them. A file is stored only after its SHA-256 matched the description, and only the record makes files a copy, so a download that stops half-way leaves nothing that could be used. Before a download the worker stores random bytes of the same size and deletes them, so a browser without the room downloads nothing, and gets the copy on the first visit that has it. No storage estimate is read, because browsers report them wrongly.

| At opening | What happens |
| --- | --- |
| A stored copy | It answers. `latest.json` is read once in the background, and anything newer is downloaded beside it and used from the next opening |
| Nothing stored | The files are downloaded, with a line above the page while something waits for them |
| Only one file changed | Only that file is downloaded |
| A newer copy that does not open | The older one answers, and those files are not tried again |
| A copy that opened before and now does not | Its files stay and are tried again next time. This time a newer published copy is used if there is one, otherwise the server answers |
| Too little room | The stored copy goes on answering; without one, the server does |
| A missing or altered stored file | It is downloaded again |
| A stored file that cannot be read | Its files stay. They are downloaded again once; when that is not possible or does not help, the server answers and the next visit tries again |
| No connection | The stored copy answers |

Safari deletes what a site stored after about seven days without a visit. That is the "nothing stored" case.

## When the server answers instead

The reasons are one closed list, `COPY_PROBLEM_CAUSES` in [`copyProblems.ts`](../src/lib/browserCopy/copyProblems.ts). "Report a bug" writes who answered and why into every report. Sentry gets the tag `game_data_from` on every event, and a warning with the tag `copy_problem` for each copy that failed, except when the cause is only a lost connection. A query string is cut from every reason before it reaches either, because it holds what the visitor searched for.

**A phone that runs out of memory** closes the page without telling it. While the copy is in use and the page is on screen, a mark is kept for that tab; found at the next opening, it means the browser closed the page. The server then answers that one opening, so the page cannot reload for ever. A duplicated tab carries the mark along and reads the same way, so these counts overstate lost memory a little.

## When the API's answers change shape

`latest.json` carries `answer_shapes`, a fingerprint of the documented parameters and answers. The site opens a copy only when it equals `READABLE_ANSWER_SHAPES`, and `readableCopy.test.ts` recomputes that value from `src/lib/api/openapi/v1.json`. So a change to the served document needs a site release, additive changes included. The session that changes `ddo-data` makes that release and lands it with the data; the rule, and how to tell whether a change needs it, is in [`ddo-data/AGENTS.md`](https://github.com/WestonChan/ddo-data/blob/main/AGENTS.md#landing-with-the-site), under "Landing with the site". In this order:

1. **Prepare this repo, without landing it.** Run `ddo-api` from the `ddo-data` branch and capture from it: `node scripts/capture-api-fixtures.mjs --api http://127.0.0.1:8089`. Read the diff of `openapi/v1.json`, change `types.ts` and the mappers to match, then set `READABLE_ANSWER_SHAPES` to the value the failing test prints. The value stands for "someone looked at the types", which no test can check. A draft pull request of this branch shows a red Published Copy run until step 2 is done, because the published copy still has the old shape.
2. **Land `ddo-data`.** Wait until its Deploy and "Publish the browser API" runs are both green.
3. **Land this repo at once,** then run the Published Copy workflow by hand.

Between 2 and 3 a visitor with a copy keeps it, with the older data. A first visit is answered by the live API in the new shape, which the released site may not be able to read, and by nothing once that API is switched off ([ddo-data#173](https://github.com/WestonChan/ddo-data/issues/173)). So step 3 never waits for another task.

## The daily check

The [Published Copy](../.github/workflows/published-copy.yml) workflow opens the site with the really published copy every day, on pull requests that touch this code, and by hand. It refuses every request to the live API. It is not part of CI, so an outage of GitHub Pages cannot turn CI red.

The check runs on Ubuntu in Chromium and Playwright's WebKit. GitHub did not always have a Mac free for WebKit, so the run went red without the WebKit job ever starting. On Linux as on the Mac, Playwright's WebKit is a separate build from Safari.

- **"Visitors keep older data, or ask the server…":** the published answers changed shape and the site has not followed. Do the steps above.
- **Anything else:** the published copy does not work in that browser. Compare with the last green run of "Publish the browser API" in `ddo-data`.

## Working on it

- `npm run dev` downloads the copy once per address, about 9 MB, so once for each new port. To start clean, delete the site's storage in the browser's developer tools.
- `npm run test:e2e` never uses the copy: its server answers `/v1/` from the captures and refuses any address they do not hold, so no browser test can reach the live site.
- `npm run test:e2e:copy` opens the built site with a small stand-in pair ([`e2e/standInPair.ts`](../e2e/standInPair.ts)), with every other address blocked.
- `npx playwright test --config playwright.browser-copy.config.ts --project=published-chromium` is the daily check on this machine.
- GitHub Pages wraps every file in gzip on its way, which `fetch` removes. Measure a download against `bytes` in the description, never against `Content-Length`.
