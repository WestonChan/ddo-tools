# Resource browser

The game-data browser at `/resources`, the only feature that reads the API today. `src/AGENTS.md` covers the frontend as a whole, including the component gallery under `dev/`; this file adds what applies here.

## Layout

- `ResourcesView` — category tabs, the item list and the detail pane in a two-column layout (no drawer, nothing modal). `resourceListState.ts` holds the list's URL state and `resourceCategories.ts` the tabs.
- `components/ItemPicker` — the search well, `filters/DeclaredFilterChipRow` over `declaredItemFilters`, and the `LedgerTable` list.
- `components/ResourceDetailPane` — the pane beside the list, with `hooks/useDetailStack` and `contexts/DetailNavigationContext` for the hybrid URL and in-memory detail stack, and the wiki compare window.
- `components/detail/` — one card definition per kind (`ItemDetailCard`, `BonusDetailCard`, and the augment, quest, set and source cards in `ResourceHoverCards`). Each is mounted in the pane and in the hover card through `StructuredDetailCard` from `src/components/DetailCard/`.
- `filters/` — the declarative filter model: declarations, then chips with their option loading, loading and error states, the applied row and clear-all. It knows nothing about items, and moves to `src/components/` when a second feature needs it.
- `queries/` — one fetcher-plus-mapper module per API resource (`items`, `sets`, `quests`, `sources`, `notes`), the detail batching (`fetchDetailBatch`, `prefetchDetailBatch`), the query hooks in `useItems.ts`, and recorded API responses in `fixtures/`.
- `dev/` — the development-only component gallery at `/dev/components`.

## Filters

- **Every filter is a `/v1/items` query parameter, never client-side matching.** A filter the API lacks is a `ddo-data` parameter, landed there first.
- `queries/itemList.ts` holds `ITEM_LIST_FILTERS`, the one table every option-list item filter is declared in: its chip, its `/v1/items` parameter, its Any/All mode and its option source. `itemList.test.ts` holds each request to the values the API accepts for that parameter. The ML range and the two toggles are declared beside the table in `declaredItemFilters` and `itemListParameters`.
- `queries/itemFilterVocabularies.ts` holds the option lists the chips load.
- A new chip, or one whose option source changes, needs a specimen in the component gallery (see `src/AGENTS.md`).

## Detail cards

The detail pane and the hover card render the same card definition and must agree. A difference between them belongs in the card definition's data, never in a `variant` check inside a component or in variant CSS that changes the layout.
