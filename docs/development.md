# Local development and verification

Run these commands from the checkout being worked on. Each worktree gets its own server and reports.

## Start the frontend

```sh
npm run dev:ready
npm run dev:ready -- --api http://127.0.0.1:8089
```

The command selects the Node major in `.nvmrc` through npm's cached Node package when the shell uses another major. On the first use, npm may need network access to obtain that runtime. It reports the commit and date of the first readable pair in the published description, checking the top pair before earlier pairs. It fails if this checkout can read none of them ([why, and what to do](browser-copy.md#when-the-apis-answers-change-shape)). With `--api` or `VITE_API_URL` it checks that API's `/v1/version` against the schema in the captured OpenAPI document instead. It warms the frontend entry modules and starts Vite on an unused loopback port. `--port 5173` requests a specific port and fails if it is occupied. `--api-commit SHA` also requires a particular API build. Stop the server with Ctrl-C.

For a local API that rebuilds authored data after saves, run `cargo xtask dev --port 8089` from the `ddo-data` checkout. Reload the frontend after the API reports a new generation to fetch the changed data. The backend's `docs/development.md` describes its watcher and verification command. Ordinary `npm run dev` remains available for the usual Vite workflow. Development and preview have no API proxy. With no explicit API, a failed copy shows recovery actions.

## Verify a change

```sh
npm run verify
npm run verify -- --browser
```

Lint (including tooling tests), the full unit suite and the production build run sequentially, limiting competing heavy jobs. `--browser` adds two Playwright suites after a successful build, one after the other: `test:e2e` on the development server, and `test:e2e:copy` on the built site with a small stand-in for the [game data kept in the browser](browser-copy.md). An independent check still runs after another check fails; a dependent check is reported as blocked. Any failed, blocked or cancelled check gives the command a nonzero exit code.

Each invocation creates `.verification/<timestamp>-<pid>/report.json` and a log per check. The report includes the Git revision, dirty file list, Node version, exact commands, exit codes and durations. It is written before and after each check, so an interrupted run retains completed results; unfinished work must be rerun. Cancellation terminates the check's process group on macOS and Linux, allowing five seconds before forcing remaining descendants to exit. `--out DIRECTORY` chooses the report directory. Do not change source files during verification or treat a report from another revision as evidence for the current tree.

## Browser tests

```sh
npm run test:e2e
npm run test:e2e -- e2e/item-detail.spec.ts --workers=1
npm run test:e2e:copy
```

The first two answer `/v1/` from the captured responses and refuse any address the captures do not hold, naming it: give the spec a route or the manifest a capture. The third opens the built site with a stand-in for [the copy of the game data](browser-copy.md).

The wrapper selects Node and an unused port. Playwright starts a fresh Vite server and waits for `/__development_ready`, which answers successfully only after the entry modules finish warming. `npx playwright test` still works with the project Node version, using port 5181 unless `DDO_E2E_PORT` is set. `PLAYWRIGHT_WS_ENDPOINT` continues to select an external browser server for sandboxes.

Every failed attempt retains its trace and screenshot, even with zero retries. Wrapper runs keep separate artifacts in `.verification/browser-<timestamp>-<pid>/`, with an HTML report under `report/` and traces under `results/`. Open a trace with `npx playwright show-trace PATH/trace.zip`. A passing retry does not erase the original failure evidence.

Traces keep screenshots, actions, console output and source code but omit page snapshots, which roughly double gallery test time. To capture page snapshots and network requests, temporarily set `snapshots: true` in `playwright.config.ts` and rerun `npm run test:e2e -- SPEC:LINE`.

CI runs the browser tests in shards ([how, and how to reproduce one](testing.md#e2e-playwright)). Shards upload traces, screenshots and test attachments as `browser-failures-<shard>-attempt-<run attempt>` for 14 days; the artifact's presence does not mean the shard failed, since passing tests can attach measurements and passing retries retain earlier failures. "Re-run failed jobs" keeps the earlier attempt's artifacts until they expire. "Re-run all jobs" deletes every artifact from the earlier attempt, so download any evidence you need first. Browser tests serve captured copies of the page's existing fonts from `e2e/fonts/`, avoiding external stylesheet timeouts while preserving the actual typefaces. `node scripts/capture-browser-fonts.mjs` refreshes those files and their Open Font Licenses; the manifest records the stylesheet URL, asset URLs and hashes. Tooling tests reject a changed page font request or modified capture until the fixtures are refreshed. Ordinary development and production keep their existing font loading.

## Captured API responses

`scripts/api-captures.mjs` is the shared manifest for recording and replaying fixtures. Include the expected status for errors in the manifest. Run `node scripts/capture-api-fixtures.mjs --api http://127.0.0.1:8089` against a local build. The address is required. Import `test` from `e2e/capturedApi.ts`, then call the `capturedApi` fixture with the manifest's file paths before navigation. It serves those exact GET requests and recorded bodies; unknown requests are aborted and fail the test at teardown. There is no fallback to the public API. `e2e/captured-api.spec.ts` exercises both successful and rejected responses.

Use this fixture for flows backed entirely by captures. Tests intentionally exercising redirects, malformed bodies, rate limits, server errors or transport failures still need explicit routes for those failure conditions. A test that serves its own lists but needs one rejection from the API takes it from `src/test/capturedAnswer.ts` ([testing](testing.md)). Existing API response contracts remain covered by the backend suite.
