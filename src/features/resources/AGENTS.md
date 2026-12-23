# Resource browser

The game-data browser at `/resources`, the only feature that reads the API today. `src/AGENTS.md` covers the frontend as a whole, including the component gallery under `dev/`; this file adds what applies here.

## Layout

- `ResourcesView` — category tabs, the item list and the detail pane in a two-column layout (no drawer, nothing modal). `resourceListState.ts` holds the list's URL state and `resourceCategories.ts` the tabs.
- `components/ItemPicker` — the search well, `filters/DeclaredFilterChipRow` over `declaredItemFilters`, and the `LedgerTable` list.
- `components/ResourceDetailPane` — the pane beside the list, with `hooks/useDetailStack` and `contexts/DetailNavigationContext` for the hybrid URL and in-memory detail stack, and the wiki compare window.
- `components/detail/` — one card definition per kind (`ItemDetailCard`, `BonusDetailCard`, and the augment, quest, set and source cards in `ResourceHoverCards`). Each is mounted in the pane and in the hover card through `StructuredDetailCard` from `src/components/DetailCard/`. `SocketHoverCard` is the exception: a socket has no pane, so it is a hover card only, drawn from the cached socket vocabulary without a request.
- `components/filterOptionCards.tsx` — `FILTER_OPTION_CARDS`, the one table from a filter’s `hoverKind` to its option card, prefetch and readiness. `ItemPicker` and the component gallery both read it; a new `hoverKind` needs an entry, which `ComponentGalleryView.test.tsx` checks, along with a seeded detail for every gallery option that has a card. A raid’s card is the quest card and requests `/v1/quests/{slug}` once, when it first opens.
- `filters/` — the declarative filter model: declarations, then chips with their option loading, loading and error states, the applied row and clear-all. It knows nothing about items, and moves to `src/components/` when a second feature needs it.
- `queries/` — one fetcher-plus-mapper module per API resource (`items`, `sets`, `quests`, `sources`, `notes`), the detail batching (`fetchDetailBatch`, `prefetchDetailBatch`), the query hooks in `useItems.ts`, and recorded API responses in `fixtures/`.
- `dev/` — the development-only component gallery at `/dev/components`.

## Filters

- **Every filter is a `/v1/items` query parameter, never client-side matching.** A filter the API lacks is a `ddo-data` parameter, landed there first.
- `queries/itemList.ts` holds `ITEM_LIST_FILTERS`, the one table every option-list item filter is declared in: its chip, its `/v1/items` parameter, its Any/All mode and its option source. `itemList.test.ts` holds each request to the values the API accepts for that parameter. The ML range, flags and include settings are declared beside the table in `declaredItemFilters` and `itemListParameters`. `ITEM_MATCH_SOURCES` includes set bonuses, crafting options, colour augments and random effects; random effects are included by default. `itemMatchParameters` writes the match parameters used by list and detail fallback requests.
- `queries/itemFilterVocabularies.ts` holds the option lists the chips load.
- A new chip, or one whose option source changes, needs a specimen in the component gallery (see `src/AGENTS.md`).

## Detail cards

The detail pane and the hover card render the same card definition and must agree. A difference between them belongs in the card definition's data, never in a `variant` check inside a component or in variant CSS that changes the layout.

## Slots, picks and matching

- `components/detail/effectRows.ts` owns `SLOT_ROW_DECLARATIONS` and `itemSlotRows`: one declaration for each served kind, rendered by the pane and hover Enchantments views. The segments are Augment sockets, each crafting system, and Random effects. `slotSegments.test.tsx` holds the declaration keys to the captured API enum and compares both cards for every kind; `socketRows.test.tsx` and the gallery cover picked and granted rows. Legacy crafting with no system is read-only and shows its served reason.
- `SocketPicker`, `SocketChoicesPicker` and `useSocketPicker` use `AnchoredMenu`. `useSocketPicker` gives the ledger one answer per row to “does this open?” (`rowDisclosure`); the arrow, the pointer, ARIA and the × all come from it. `queries/socketChoices.ts` owns the address, request builder and choice fetcher. Colour sockets read `/v1/augments?slot=…`; crafting slots read their system’s `/options?slot=…&option_set=…` or `/augments?slot=…`; random effects read `/v1/random-effects?option_set=…`. Grants use their served kind and system. Recipes never add choices to a slot.
- `socketPicks.ts` declares the card’s input. `hooks/useSocketPreview.ts` holds the Resources preview inside the item-keyed pane: choose, clear, Reset and recipe selection. Choosing a replacement resets its recipe position and clears granted descendants. The card keeps no second copy. Hover cards take the same read-only picks input; a normal newly opened card starts empty.
- `queries/entityReferences.ts` maps served references through `toEntityReference` into `EntityReference`; `queries/matchEvidence.ts` maps effects, sets and set tiers through `toMatchEvidence` into `MatchEvidence`, shared by item evidence, picker choices and a slot’s first match. `useItemMatch` first checks compatible cached list pages, then asks `/v1/items?slug=…&limit=1` with only match parameters.
- `socketMatchRequests` fetches a choice list’s matches once per requested bonus or set, respecting the include settings; `mergedMatchEvidence` unions them by choice identity. `matchEvidenceKinds` and `MatchLegend` retain every reason a row is tinted, in the picker, selected slot and enchantment table, in pane and hover. The parameter-agreement and captured-evidence tests hold these readers together; source text scanning does not prove mapper equivalence.

## Costs and source cards

- `queries/costLines.ts` owns `toCostLine`, the mapper into the branded `CostLine` from `src/lib/costLine.ts`; only `createCostLine` constructs it. `costLineTargets.ts` declares whether a name opens an item, list, rule or nothing. `ResourceCostLineName` supplies the shared `CostLineList` name cell. List/rule cards resolve through their vendor or crafting-system owner’s detail, with no separate definition request.
- `queries/recipes.ts` owns the single `Recipe` model, `recipeGroup` and whole `costLines`. `toCraftingSystemRecipe` and `toCraftingRecipeEntry` share the common mapping. `RecipeRow` renders `RECIPE_ROW_PARTS`; `RecipeRow.test.tsx` accounts for every captured recipe key, rendered or explicitly unshown.
- `SourceRow` draws one way to get the item in Obtained from, in both variants; `ItemDetailCard` gives each recipe with its own cost an entry, and recipes with identical costs within a system merge in `recipeAlternatives.ts`, which also words what sets a choice’s recipes apart (`recipeDifferences`). `craftingPickCosts.ts` prepares the picks, their Total by cost kind and slug (`costLineKey`), and `possibleTotalLines`, every Total a choice of one recipe per pick can give. `CostToCraft` measures those lines once per width and keeps room for the tallest, so choosing a recipe moves nothing. `RecipePicker` is the button and its list. Each slot row carries the heading it sits under (`groupHeading`), and a pick names its crafting place only when that heading does not. A pick with no served price keeps its no-cost note, written in one place. Picks are previews, not stored gear.
- Text in the item card sits on the shared detail lines (`docs/styling.md`, Detail lines). Place a new row with the published properties, and run `e2e/item-detail.spec.ts`, which measures every line of text.
- Pane and hover share content. The renderer alone reads `variant`; section declarations name any brief view or entry cap. Stylelint’s `ddo/no-hover-layout` parses selectors and rejects ordinary declarations on every hover-scoped descendant, including future classes. Shared styles consume the declared scale tokens; a hover rule cannot hide a socket name or crafting cost.
