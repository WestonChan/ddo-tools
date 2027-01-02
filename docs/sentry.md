# Sentry setup

DDO Tools uses [Sentry](https://sentry.io) for automatic error capture in production. The integration is **fully optional** — the app builds and runs without any Sentry credentials configured. When unconfigured, automatic capture goes silent and the rail's "Report a bug" row still opens a pre-filled GitHub issue.

## What Sentry adds when configured

- **Automatic exception capture** — every render error caught by a React error boundary, every async error from `setTimeout` / `Promise`, and the SW-registration `.catch()` get sent to your Sentry project.
- **Session Replay** — Sentry records DOM mutations + console events around an error, so you can rewind and see what the user did. All text and inputs are masked by default ([src/lib/sentry.ts](../src/lib/sentry.ts)).
- **Source-map symbolication** — uploaded by `@sentry/vite-plugin` during CI builds; production stacks resolve to the original TypeScript source.
- **GitHub-issue correlation** — clicks on the rail's "Report a bug" row include the most-recent Sentry event ID + replay ID in the issue body, so you can pivot from a user report into the Sentry dashboard.

## Game data errors

The `game_data_from` tag is `chosen-api`, `opening-copy`, `copy` or `no-copy`. [Copy failures](browser-copy.md#when-the-copy-fails) are sent immediately at level **error**, including recovered failures, online download failures and failed background updates. The fingerprint `['game-data-copy', cause]` groups one issue per cause. The `copy_problem` tag names the cause. The `copy_outcome` tag and the event text say what the site did next.

| Outcome | Action |
| --- | --- |
| `second-try` | Tried again automatically |
| `message` | Showed the visitor a message |
| `older-data` | Kept a working pair after an update failed |
| `from-storage` | Opened verified stored files despite an earlier failure |
| `from-memory` | Used memory when the files could not be stored or read back |

Each cause and outcome is sent at most once per page load, even across repeated clicks. A failed second try can therefore send two events. An outage can use the monthly allowance quickly. Failure details lose URL queries and fragments before capture and pass through the same cleaning transport as other events.

Unsupported browsers and unavailable or refused storage send no copy error. A full disk sends `no-room`. An unreadable file, unexpected storage error or stalled storage operation sends `storage-failed` with the operation or error detail. Only a failed attempt to open the API itself sends `would-not-open`. When `navigator.onLine` is false, the site drops connection, interrupted download and code-loading failures. Other causes wait in memory until the connection returns. Closing the page loses those events. A browser can claim to be online while Sentry is unreachable.

Only a 2xx response to an event for this cause on this page confirms delivery. Until then a stopped copy offers **Report a bug**. A missing DSN, blocked request, empty response or 429 leaves that option available. The page cannot detect a server-side filter discarding an accepted event.

## One-time setup

### 1. Create a Sentry project

1. Sign up at [sentry.io](https://sentry.io). Free tier covers 5k events / 50 replays per month — plenty for a hobby project.
2. Create a new React project. Sentry shows you a DSN string of the form `https://<key>@<org>.ingest.sentry.io/<project-id>`.
3. Note your org slug and project slug from the URL bar (e.g., `https://<org>.sentry.io/projects/<project>/`).

### 2. Configure local development

Copy [`.env.example`](../.env.example) to `.env` and fill in:

```
SENTRY_DSN=https://<your-key>@<org>.ingest.sentry.io/<project-id>
```

Restart `npm run dev` after editing `.env`. Sentry init logs `[sentry] no DSN configured; skipping init` when the DSN is missing — once configured, that line goes away and capture starts working.

Optionally, set `SENTRY_ORG` to your org slug (the part before `.sentry.io` in your dashboard URL — e.g. `weston-00` for `https://weston-00.sentry.io/...`). When set, the rail's "Report a bug" issue body includes a clickable Sentry replay URL so you can jump from a GitHub issue straight into the recorded session. Without it, only the replay ID lands in the body and you'd look it up manually.

`SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` are needed for **CI source-map upload** (used by `@sentry/vite-plugin` during production builds). They're not needed for local dev.

> **Browser-extension blocking.** Most ad/tracker blockers (uBlock Origin, Brave Shield, AdBlock, AdGuard, Privacy Badger) include `*.ingest.sentry.io` on their default blocklists, so you'll see `net::ERR_BLOCKED_BY_CLIENT` in the console when an event tries to upload. To verify locally, whitelist `localhost` in your blocker. In production, expect ~25-40% of users to be filtered this way — typical industry baseline. If the loss matters enough later, set up a Sentry tunnel (a same-origin endpoint that proxies to Sentry; a Vercel Edge function or a route on `ddo-api` would do).

### 3. Configure production builds

On Vercel the variables come from [Vercel's Sentry integration](https://vercel.com/integrations/sentry), connected 2026-10-05 and scoped to **Production**. Vercel warns that its `SENTRY_AUTH_TOKEN` is readable by anyone on the Vercel team and won't let a variable an integration manages be made sensitive; that is accepted while the team is one person. If the team grows, uninstall the integration, revoke its token in Sentry, and add the four variables below by hand with **Sensitive** on for the token. Vercel only rebuilds when something deploys, so redeploy after changing them. Vite only exposes `VITE_`-prefixed variables to client code, so [`vite.config.ts`](../vite.config.ts) inlines `SENTRY_DSN` and `SENTRY_ORG` explicitly with `define`; the token and project slug stay build-side.

For the GitHub Actions build check, add the same four as repo secrets (Settings → Secrets and variables → Actions):

- `SENTRY_DSN` — same DSN as local. Inlined into the production JS bundle. DSNs are write-only ingestion keys, designed to be public, so shipping it in the bundle is safe.
- `SENTRY_ORG` — your Sentry org slug. Inlined into the bundle so the rail's "Report a bug" can build clickable replay URLs.
- `SENTRY_PROJECT` — your Sentry project slug. Build-time only (source-map plugin).
- `SENTRY_AUTH_TOKEN` — generate at [sentry.io/settings/account/api/auth-tokens/](https://sentry.io/settings/account/api/auth-tokens/) with `project:releases` scope. **Secret** — used only by the build-time plugin and never inlined into the bundle.

The CI workflow ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) forwards all four to the build step. When any is missing, the Vite plugin falls back to no-op for source-map upload — the deploy still succeeds, you just don't get symbolicated stacks.

## Privacy

- **Page and request addresses lose their queries and fragments before they leave the browser.** This keeps item searches out of errors, messages, breadcrumbs, streamed spans, replay events and recordings. The SDK’s `dataCollection.urlQueryParams: false` prevents integrations from collecting query parameters separately. The [transport](../src/lib/sentry.ts) checks every envelope, including its headers and nested fields, because streamed spans and Replay bypass `beforeSend`. It reads the recording as JSON and updates its byte count. Only CSS fields in rrweb snapshots use CSS `url(...)` syntax. Same-document SVG references such as `url(#clip)` and element IDs in click breadcrumbs such as `div#root` stay intact. In ordinary text, punctuation such as semicolons and braces stays part of the query and is removed with it. The [URL filter](../src/lib/urlWithoutQueryOrFragment.ts) preserves the original address prefix. Replay compression is off so this check can run, which increases upload size. Binary payloads cannot be checked and are rejected.
- **Error and message reports omit request headers and the user object.** The `beforeSend` hook removes both. The data collection settings also disable user information, cookies and HTTP bodies.
- **Replay masks text + inputs.** `replayIntegration({ maskAllText: true, maskAllInputs: true })` ([src/lib/sentryReplay.ts](../src/lib/sentryReplay.ts)) means recorded sessions show only structural DOM changes — character names, build descriptions, custom inputs are redacted in the replay viewer. When enabled, Replay is added with `Sentry.addIntegration` right after `Sentry.init`, from its own lazily loaded chunk, so it stays out of the startup bundle; the trade-off is that the first few hundred milliseconds of a visit are not in its buffer. The rail reads the replay ID through `getClient().getIntegrationByName('Replay')`, never `Sentry.getReplay()`, which would put Replay back in the startup bundle.
- **Errors leave the user's device.** When configured, any caught error is uploaded to Sentry's servers. If that's not acceptable for your deployment, leave the DSN unset — the app falls back to the GitHub-issue flow only.

## Environments

[`initializeSentry()`](../src/lib/sentry.ts) skips `*.vercel.app` entirely. Visitors on those preview links send no errors, traces or replays.

On other hosts, including `ddo-tools.com` and localhost, browsers that report `navigator.webdriver` as true or include `Claude/` in their user agent still send errors, including game data errors. They send no load timings or session recordings, even when an error occurs. Sentry’s default session health reports are separate from recordings.

Events carry Vite's mode as their Sentry environment: `development` from `npm run dev`, `production` from `npm run build`. With a real DSN in `.env`, development sessions report too. Filter the Sentry issue list to `environment:production` to see only the live site.

## Sample rates

In both environments, [`initializeSentry()`](../src/lib/sentry.ts) omits all three sample rates and browser tracing for either automation signal above. It never loads the Replay chunk for these browsers.

All other browsers with Sentry enabled use these rates.

| Setting | Dev | Prod |
|---|---|---|
| `tracesSampleRate` | 1.0 | 0.1 |
| `replaysSessionSampleRate` | 1.0 | 0.1 |
| `replaysOnErrorSampleRate` | 1.0 | 1.0 |

Full capture in dev means you can verify the integration works during build-out. Light sampling in prod protects the free-tier quota once the site has visitors. Adjust `import.meta.env.DEV ? 1.0 : 0.1` in `initializeSentry()` if your usage profile shifts.
