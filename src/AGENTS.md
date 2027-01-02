# Frontend

Conventions for the React app under `src/`. The root `AGENTS.md` covers the whole repo; this file adds what applies to code in this folder. `src/features/resources/AGENTS.md` adds the resource browser's rules.

## Layout

- `app/` — shell only: `AppLayout`, `AppNavBar` with `NavBarCharacterCard`, `StartupFontGate`, `routeComponents` (eager route views: landing, not found, the small wireframes for Damage calc and Farm checklist until their phases), `lazyRouteViews` (every feature view, loaded on demand from the feature's `lazyViews.ts`; see Loading in `docs/architecture.md`). There is no bottom bar: warnings and the bug-report row live in the rail. The shell should still render with every feature removed.
- `router.tsx`, `appPaths.ts` — the TanStack Router tree and the path list.
- `features/` — one folder per domain feature, each owning its views, components, types and CSS:
  - `character/` — characters, lives, past lives, the build selection context (`useCharacters`, including the comparison build), and the `StatsPanel` shell with its placeholder data.
  - `build/` — `BuildPlanView` (hash-anchored `PageSection`s and scroll-spy), `BuildOverviewView` with the `Hotbars` components (dnd-kit; pure state in `hotbars.ts`; placeholder catalogs in `data/`), and `BUILD_PLAN_SECTIONS` (the rail reads it through the feature barrel). Phases 7 and 12 fill the rest.
  - `gear/` — the `GearView` scaffold (set tabs, Finder / Compare, the 15-slot tile grid). Phase 8 makes it real.
  - `landing/` — wordmark, entry tiles (the Characters tile takes the active-character summary as a prop), site and DDO patch-notes cards, footer. `landing/data/sitePatchNotes.ts` is the user-facing changelog.
  - `resources/` — the game-data browser, the only feature reading the API today. See its `AGENTS.md`.
  - `settings/` — theme, accent and app settings (owned content and data sections are placeholders until Phase 13).
- `components/` — shared UI: `Modal` (centered only), `ConfirmModal`, `ErrorScreen`, `ErrorCard`, `ApiGate`, `WikiLinkIcon`, `CostLineList` (the quantity, × and name grid used by every price and recipe), `EditableText`, `AnchoredMenu` (the one popover: outside-click and Escape close; a card opened from it counts as inside it), `Combobox` (the one searchable picker, single or multi), `LedgerTable/` (the one table: sort, resize, reorder, columns fitted to its width, gutters, rows that open something, virtualized or plain body, heading rows, arrow-key rows), `SeparatedFacts` (the one way to draw facts side by side, a thin line between them), `factsAsPlainText` (the same list as text) and `HiddenComma` (a pause for a screen reader and copied text), `FoldArrow` (the arrow of a row, heading or line that opens, cropped to its glyph), `Fold/` (the one way to cut a list, a text or a block short: its line opens and closes it and stays at the top while what it opened scrolls), `HoverCard/` (`HoverCardProvider` mounted once in `AppLayout`; `useHoverCard` for cards: spread `actingProps` on something whose click acts, `nameProps` and `keyboardProps` on a name whose click opens and closes the card; `useHoverCardControl` only for a list with one card for many options, which lint allows in `Combobox` and `SocketPicker`; a card is made by `createHoverCard`, and in the Resources feature only by its table of cards; `HintMark` for a mark whose only action is its hint, `HintAnchor` or `data-tip` for a hint on or around a control; there is no separate tooltip component), `DetailCard/` (the card shell detail views and hover cards share, and `DETAIL_LINES`, the lines its text sits on), `GitHubMark` (the one inline brand SVG), `PageSection` (titled, anchorable section header) and `WireframePlaceholder` (dashed block for views whose phase has not shipped). Icons come from `lucide-react`; there is no hand-rolled icon module.
- `hooks/` — shared hooks only. A module with no React in it belongs in `lib/`. Server-data hooks live with their feature (`features/resources/queries/useItems.ts`) on top of `lib/api/`.
- `lib/` — non-React helpers: `api/` (the client and response types for `ddo-api`), `sentry`, `githubIssue`, `costLine` (the branded `CostLine` and its constructor), `accent`, `persistedState`, `cutTextHint` (the whole text as a hint, only while a row cuts it short), `wiki/`.
- `stores/` — shared Zustand stores. Does not exist yet; Phase 5 introduces it.
- `test/` — Vitest setup and helpers, and the repo-structure tests.

## Dependency direction

Imports flow downward only, enforced by `no-restricted-imports` in `eslint.config.js`:

- `app/` may import from `features/` and shared code (`components/`, `hooks/`, `lib/`, `stores/`).
- `features/` may import from shared code.
- Shared code never imports from `features/` or `app/`.
- Features never import from `app/` or from each other.

When one feature needs another's data, `app/` composes them: the character feature exposes a hook (`useActiveCharacterSummary`) and `LandingRoute` in `app/routeComponents.tsx` passes its result into `LandingView` as a prop, whose shape the landing feature declares.

## File naming

Identifier naming is in the Naming section of the root `AGENTS.md` and in `docs/naming.md`; this section covers only file-system traps.

- **Never put `foo.ts` and `Foo.tsx` in the same folder** (enforced by `local/no-case-colliding-modules`). macOS is case-insensitive, and Vite resolves an extensionless import by trying `.ts` before `.tsx`, so `./Foo` matches `foo.ts` and silently imports the wrong module. `tsc` does not catch this; it surfaces at runtime as `Element type is invalid`. Name each file after what it exports (`characterContext.ts` and `CharacterProvider.tsx`, not `characterContext.ts` and `CharacterContext.tsx`).
- Name a context file after its context, as `features/resources/contexts/DetailNavigationContext.tsx` does, not `context.ts`.

## Barrels (`index.ts`)

- A barrel re-exports its own folder's public surface, never a sibling folder's module (enforced by `no-restricted-syntax` on `src/**/index.ts`). `hooks/index.ts` must not re-export from `lib/`: it would misreport what the folder owns and hide a cross-folder edge. `lib/` has no barrel at all by design.
- A barrel lists what other folders import from it, nothing more. `noUnusedLocals` cannot see through a barrel (an entry counts as a use), which is how Phase 4k found 29 dead icon exports, so knip (`npm run lint:dead-code`, part of `npm run lint`) fails on any export, barrel entry or file nobody imports. Types used inside their own file may stay exported (`knip.json` `ignoreExportsUsedInFile`), since they document a public shape.
- Import across folders through the barrel. Deep imports are fine inside a folder and where they are load-bearing (a test importing a test-only reset, or mocking that exact path).

## Component gallery

`/dev/components` (dev server only; `features/resources/dev/`) shows every branch of a shared interface component with static data, pane and tooltip side by side. Add or adjust a specimen in the same change as a component branch: an item or source in `galleryItems.ts`, a `gallerySpecimens.ts` entry naming the branch, and a rail section in `componentGallerySections.ts` if the area is new. Filters use `galleryFilters.ts`, and their options open the same hover cards as Resources: an option with a card needs its detail seeded there. `galleryReferences.ts` requires a reference for each kind at compile time. `GALLERY_CARDS` shows every Resources kind open in both pane and hover in “Every kind of card”, including the socket. Hints have no detail view. `e2e/card-looks.spec.ts` compares rendered kinds in each view with `CARD_KIND_LABELS` and fails if a kind is missing. `galleryCardSearch.test.tsx` checks search marks across the seeded cards. Slot specimens cover colour sockets, Dinosaur Bone mirrors, Vaults fixed options, choices with zero, one or several lines (including a long Green Steel augment), a line without type or value, a set-only choice, granted sockets, legacy read-only crafting, random effects, matching choices, picker states, a filled colorless socket (the longest slot name), and crafting costs with a served price, a stated reason or neither.

Every hover card, picker and filter query must resolve inside the gallery’s seeded client, for any search text. `GalleryQueryClient` replaces query functions with `galleryQueryResponse`: picker searches filter seeded rows, an unknown picker/filter combination returns an empty list, and an unknown non-picker query fails locally. Nested cards share that client. Never fall through to the API or add a special seed for one test search string.

`ComponentGalleryView.test.tsx` checks section/specimen coverage, source and stat kinds, card section keys, every recipe part’s variants, every cost-line kind, list/rule states, picker addresses (including granted slots), filter option sources, match evidence and pane/hover slot parity. It also checks independent StrictMode replay per section. `e2e/component-gallery.spec.ts` rejects `/v1/` requests while opening cards, filters and pickers, typing arbitrary searches, and leaving the gallery with a card open, ordinary or pinned. It checks the shared cost grid, including vendor prices; the gallery and focus-ring walks cover every specimen through section-sized cases. These checks cover declared variants and exercised queries; they do not prove arbitrary future component code correct.

## Interaction patterns

- **Add and remove controls:** left-click adds or increments, right-click removes or decrements, following DDO's in-game patterns (enhancement spending, for example). Apply it to pip counters, stack selectors and similar controls; `hooks/useAddRemoveGestures.ts` implements it.

## Docs to read first

- **Styling** — before editing CSS or component styling, read `docs/styling.md`: design tokens (`--bg`, `--tint`, `--accent` and the derived ones), BEM naming, native CSS nesting and theming.
- **State** — before adding or changing a shared-state hook in `hooks/`, read `docs/state-management.md`: when to use `useSyncExternalStore` (state many consumers share, or external and async) versus `useState` (one component) versus the persisted-state primitive (`lib/persistedState.ts` with `usePersistedState`, the only code allowed to touch `localStorage` or `sessionStorage`). The anti-pattern to avoid is `useState` plus `useEffect` for shared async data, which flashes stale state on every consumer's first render.
- **Tests** — before writing or changing a test, read `docs/testing.md`. Vitest tests (`*.test.{ts,tsx}`, beside the code they cover) run in jsdom: mock the query hooks or `fetch`, never call the API, and don't duplicate a test that already exists. Playwright specs (`e2e/*.spec.ts`) run against the real dev server: don't mock React internals, and reset shared state in `test.beforeEach`.

## Checking a change in the browser

After building or changing a frontend feature, look at it in a browser. In Claude Code, use the built-in browser:

1. Open the preview with `preview_start` (`name: "dev"` in `.claude/launch.json`), which attaches to the dev server on port 5173; if none is running, `name: "dev-start"` launches `npm run dev`.
2. Navigate to the page (base URL `http://localhost:5173/`). The browser downloads the published game data on the first visit, which waits for it, and answers from it (`src/lib/browserCopy/`, [`docs/browser-copy.md`](../docs/browser-copy.md)). If the copy fails, check the message and recovery actions on the page. Development and preview have no API proxy. Set `VITE_API_URL` to read a local `ddo-api` instead.
3. Take a screenshot to inspect the rendered page, read the accessibility tree to check structure and find controls, and read the console for runtime errors. The Browser pane may draw no frames until a screenshot asks for one, so a screenshot can catch a colour transition part-way: take a second one before calling a colour wrong.
4. Check the layout, that the accent color is applied consistently (the accent color and light or dark mode are both user settings, so assume no particular hue or background), that nothing fails to render, and that the feature works.

Leave the dev server running when you finish.
