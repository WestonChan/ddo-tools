Status legend: ✅ done · 🚧 in this phase · 📋 planned (future phase, see tag) · ❌ won't do · ⚠ needs a decision or verdict before it can be fixed

How DDO's crafting and upgrade systems are modelled: the current state, and the decisions that
led to it. Decisions recorded 2026-08-03 (user-delegated, while landing Phase 4m slice 1b). The
shared model was built in ddo-data#66 (landed 2026-11-15, under the crafting epic ddo-data#72);
the per-system work is ddo-data#67 to #71. This file owns the reasoning. The file forms are in
ddo-data's `data/README.md` under "Crafting systems", and what the API serves is in ddo-data's
`docs/served-changes.md`.

## Current state — one shared model, filled from the wiki

This note gives no current totals, because they change with the data. To count something, build
the database in ddo-data (`cargo run -p ddo-etl -- build --data data --out ddo.db`) and query it,
for example `sqlite3 ddo.db 'SELECT COUNT(*) FROM crafting_recipes'`. The tables are defined in
ddo-data's `crates/ddo-model/src/schema.rs`.

The data lives in ddo-data's files and is served by its API. The three disconnected shapes this
file used to describe (sockets on items, augments as entities, prose `crafting_*` rows) are one
model now:

1. **Systems, stations, recipe groups, recipes.**
   - A crafting system links the stations it is crafted at (each stored once) and can state what unlocks it; recipes also carry their own unlocks.
   - Each system breaks into recipe groups. A group either fills a slot on an item and names its socket label, or is a whole-item action, such as Catalyst Crafting's "Item upgrade".
   - Recipes belong to a recipe group. "Recipe group" replaced the earlier "step" (ddo-data#105), because many systems' slots have no order.
2. **Costs.**
   - A recipe group holds the cost lines all its recipes share, stored once; a recipe holds only its own.
   - The API serves each recipe its whole cost, its own lines then its group's, and never the split.
   - A cost line says which items it accepts: an ingredient; a currency; a named item (The Blood Stone in a Catalyst recipe); an item list, any one of the items it names (Epic or Legendary Demon Scale Armor, two items); or an item rule, any item that fits it (Attuned Weapons: an Attuned item whose category is Weapon).
   - Each item list or rule is stored once and served with the system or vendor that asks for it.
3. **Ingredients are shared.** Each ingredient has one entry, used by name from every system that needs it. The 17 that stood for "an item of some kind" became item lists and rules (ddo-data#105).
4. **An item's slots come in three kinds** (ddo-data#105). One classification, by slot type, decides every slot's kind, and a HARD check gives every slot type exactly one kind:
   - **Augment sockets:** the standard colours, Sun and Moon.
   - **Crafting slots:** what a player modifies through a crafting system. A recipe group fills the slot, or the slot mirrors one: Dinosaur Bone's four artifact accessory slots. Dinosaur Bone's and Lamordia's augment-taking slots are crafting slots, not augment sockets. Legacy ToEE upgrade slots have no system and stay read-only until ddo-data#113 removes legacy items.
   - **Random effects:** rolled when the item drops (flagged `is_rolled_on_drop`), such as Prismatic Cloak's variants.
5. **What goes in a slot.**
   - A crafting slot with fixed choices offers its own socket option set, stored once and shared by the items that carry it. Recipes price those options; they never add options from other items' sets (ddo-data#105).
   - Augment-taking slots offer the augments that fit them.
   - Each kind's choices are listed by that kind's list route, with the same filters as everything else:
     - `/v1/augments?slot=`;
     - `/v1/crafting-systems/{system}/options` and `/augments`;
     - `/v1/random-effects`.
6. **Slot order** (ddo-data#105). A system states whether an item's slots must be filled in their listed order:
   - `sequential`, such as Vaults of the Artificers' Tier 2 before Tier 3;
   - `any`, such as Dinosaur Bone's Claw and Fang.
   - A system none of whose items carries or can gain two of its slots needs no statement: it serves `any`.
   - The other systems' slot orders are stated from a wiki read, or the maintainer's in-game knowledge where the wiki is silent, each with a citation.
7. **Sources and making recipes.**
   - A crafted item is sourced to its crafting system and takes the system's pack. No pack is stored on an item; packs through ingredients are ddo-data#83.
   - Every crafted item is linked to the recipe or recipes that make it, or records why it has none (ddo-data#105).
8. **Upgrade choices and recipes.** Where a slot's recipe group has recipes, each choice an item offers is linked to the recipe that makes it for that item, or records why none is known (ddo-data#112). Groups with no recipes yet, such as Essence Crafting's, have neither. Items share sets of choices, so a link names the item, not the set.

Not yet built:
- the rest of the per-system work, including tier properties beyond Thunder-Forged's (ddo-data#67 to #69 and #71);
- ingredient sources (ddo-data#83);
- persisted Gear choices and the broader crafting workflow (ddo-tools#86, ddo-tools#141).

## The decided target model

Constraint set by the user: **all crafting systems in one table set** — one schema expressive
enough to model how crafting works for each system; no per-system tables.

- ✅ **D-CS1 — One registry, one mechanics shape.** Built in ddo-data#66. Every system is a row
  in `crafting_systems`; every system's mechanics are
  **recipe groups → choices (augments or a socket option set) → recipes (the costs)**. Systems
  differ in how their wiki pages were read, never in storage shape. The content came from wiki
  readers writing data files, not from per-system scrapers.
- ✅ **D-CS2 — Slot types are a first-class table.** Slot labels live in `augment_slot_types`.
  A `crafting_recipe_groups` row (called `crafting_steps` until ddo-data#105) links the system
  to the slot it fills. It names the same label the item’s slot does; a whole-item group
  such as Catalyst’s item upgrade has no slot.
- ✅ **D-CS3 — Pools resolve uniformly.** A slot's candidates are the augments of its label or
  the options of its socket option set; a label takes one or the other, checked at build. Recipes
  link to the augments or set options they make. Augments stay their own entity.
- ✅ **D-CS4 — Rebuild the content, don't repair it.** Done by the fill in ddo-data#66. The prose
  rows are gone, and the build rejects the old file forms by name.
- 📋 **D-CS5 — Deterministic upgrades are systems too, and no items are synthesized** (Phase 4h,
  ddo-data#69). The shape is proven: whole-item groups, recipes carrying the ingredient cost,
  options that grant sockets, and Vaults of the Artificers as a system with its own recipes.
  Fountain of Necrotic Might and the epic altars follow in ddo-data#69. Upgrade *states* never
  become synthesized `items` rows.
- 📋 **D-CS6 — The augment-side tier split** (Phase 4h, ddo-data#67). Slave Lords has
  one-to-one augment pairs that differ only in amount between Heroic and Legendary
  (Intelligence +5 / +13); whether that is one augment whose value follows the item's grade is
  decided there.
- ✅ **D-CS7 — One slot table on the item side; ownership and kind live on the system side.**
  - Storage keeps one ordered `item_augment_slots` table, colour and crafting slots together.
  - Since ddo-data#105, a slot's kind (augment socket, crafting slot, random effect) and its system come from one classification of its slot type (`slot_type_kinds`), which every reader uses.
  - The API serves an item's slots as three arrays, by kind, each keeping the item's slot order.
  - The re-open trigger (a system needing per-slot attributes) has not fired.
- ✅ **D-CS8 — No craftable flag on effects.** Held: an option's effects live on its socket
  option set, never as the item's own effects, so a Green Steel blank sums as a blank. The
  planner applies the player's crafted and socketed choices at compute time.
- ✅ **D-CS9 — Options can grant sockets, not just bonuses.** Built as grant rows for socket
  options, augments and recipes, served as `grants_sockets`. Each granted slot carries its kind
  and system (ddo-data#105), so a granted crafting slot's picker knows which system's list to
  read. An item's files hold only the sockets it has; a craftable socket is a choice the planner
  materializes.
- 📋 **D-CS10 — Cannith folds in last** (Phase 4h, ddo-data#71). The `crafting_enchantments`
  trio this decision described no longer exists; Cannith arrives on the shared model in
  ddo-data#71. Its prefix, suffix and extra slots offer augments, but have no recipes yet.
- ✅ **D-CS11 — A slot offers its own choices; recipes price them** (ddo-data#105).
  - A crafting slot's choices are its own option set's options, or the augments that fit it.
  - A recipe in the slot's group prices a choice and never adds one.
  - Before this, a slot also offered every option any recipe in its group could price. For example, Epic Blasting Chime's Vaults Tier 3 option appeared in 111 other items' slots, and 508 search results matched only through other items' options.
  - "Can gain" (the slots an item can reach through grants) follows the same rule. A lint-run agreement test ties the model's reach to the API's choice paths.
- ✅ **D-CS12 — Choices come from list routes, not a choices route** (ddo-data#105). The
  maintainer: "in general choices shouldn't need to have a specialized choices endpoint but
  should be able to use filters on the corresponding api list view".
  - Each slot kind has a list route, crafting under its system so the source is obvious.
  - A picker reads that route at the slot's address, and match marks are the same request plus filters.
  - The item list's `matched` evidence is the union of the choices that contribute to any requested bonus or set; the routes keep normal filtering. A test holds the evidence equal to the union of the route's single-filter answers.
- ✅ **D-CS13 — Slot order is per system** (ddo-data#105). The maintainer: "things that have steps w/ strict order is prob defined per crafting system rather than by step name".
  - `slot_order` is `sequential` or `any`, and sequential means the groups' display order.
  - Where no item carries or can gain two of a system's slots, the value is derived, not stored, so it cannot go stale. A stated value wins.
  - The stated values are cited. Readers settled 15, and the maintainer settled 3 where the wiki is silent.
  - Green Steel items' accessory aspect moved before Tier 3 to make the display order the game's order.

## Frontend deliverable (rides each system's slice)

✅ **Show craftable things on the Resources page** (ddo-data#105, ddo-tools#146). Item detail separates the item’s own enchantments from its augment sockets, crafting slots and random effects. The shared picker previews a choice, its effect lines and any granted slots; Reset clears the preview. D-CS8’s display half is built: choices remain separate from innate effects. Stored Gear choices and the broader workflow remain with ddo-tools#86 and ddo-tools#141.

- ✅ A cost line says which of five things it is (`kind`: ingredient, item, item list, item rule, vendor currency) and always carries a `name` and a `slug`. The site maps every served line through `toCostLine` into one `CostLine` and renders it with `CostLineList`. On an item's price line and on a recipe's cost line, a line that names an item, a list or a rule opens that card; inside a vendor card's item rows the price stays plain text, because each row is one button (ddo-data#105).
- ✅ A crafting system's hover card shows each recipe as a row: its name and recipe group, with the tier shown unless the group already names it ("Heroic · Prefix", but "Legendary upgrade"), what it makes or adds, and its whole cost as one list. What it makes names the item it upgrades, or lists the choices alone when several items share the recipe, ending with “(varies by item)” when those items do not all offer the same choices (ddo-data#112). The row is one component, `RecipeRow`, whose parts are declared in `recipeRowParts.ts` with the served keys each reads (ddo-data#105).
- ✅ Phase 4h — The item card shows an item's slots by kind: augment sockets, one segment per crafting system, and random effects, each with one shared picker that lists the kind's route at the slot's address and marks choices from the union of its single-bonus and single-set requests, under the list’s include settings (ddo-data#105, ddo-tools#146).
- ✅ Phase 4h — Cost to craft is a section of its own with the costs of crafting picks and socketed augments, open at first; the Total shows five ingredients and one line opens the rest and every pick (ddo-tools#173). Each pick chooses one of its served recipe alternatives from a “Recipe 1 of 6” button; identical costs within a system merge. Total combines cost lines by kind and slug. Choosing a recipe moves nothing; the room kept is what the tallest real choice needs. Each choice shows its own item's recipe, or why none is known (ddo-data#112); a pick with neither shows “No cost listed”; random effects are excluded. The section appears for a non-random pick even when it has no listed cost.
- 📋 Phase 4f — ddo-tools#44 mounts the same row in the crafting system's own pane, with what the row leaves unshown today (`note`, `unlocks`, `slot`, `grants_slot`, `yields_ingredient_slug`) and its grouping by tier.
- 📋 Phase 4f — An augment's recipes and their costs show on the augment's own detail, when the Augments tab has one (the maintainer's call during ddo-data#105; no chunk exists for that tab yet). The candidate dropdown showed them from 2026-09-29 (site 0.0.15) until the list became a table on 2026-10-02 (`f471c46`). The site still maps them (`toCraftingRecipeEntry`) and `RecipeRow` renders an augment's entry, so the tab only has to mount it.
- 📋 Phase 8 — A served cost line’s tier is the ingredient’s, not the recipe’s grade. The site’s `CostLine` currently keeps kind, slug, name and quantity; Gear (#86) can add tier when its display needs it.

## Implementation order (each system = one verified slice)

1. **Slave Lords** (ddo-data#67) — proves the named-slot and heroic/legendary-grade path end to
   end.
2. **Green Steel / Legendary Green Steel** (ddo-data#68) — tier groups with choice pools and
   ingredient chains; biggest player demand.
3. **Fountain of Necrotic Might + epic altars + Vaults** (ddo-data#69) — deterministic upgrades
   (D-CS5).
4. ✅ Thunder-Forged, Alchemical, the rest (ddo-data#70). ddo-data#165 gave the remaining
   systems their stat lines. Every crafting choice serves the lines, set or slot it gives,
   under the name the game prints, or is listed with a reason. A test in ddo-data
   (`crates/ddo-etl/tests/crafting_choice_lines/`) checks every system for a choice that gives
   nothing and has no listed reason, and checks that each socket option
   serves the names it prints.
5. Cannith fold-in (D-CS10, ddo-data#71).

- ✅ Phase 4h — A tier's base properties belong to the recipe group (ddo-data#66). Every option in the group shares them. Thunder-Forged is the only system whose recipe groups carry effect lines so far (ddo-data#70). Its Tier 1, 2 and 3 groups give an off-hand Orb Bonus of +10, +11 and +12 respectively while blocking (reader R14, ddo-data#46). The Tier 0 orb itself carries +9. The Tier 0 recipe group and the Blinding Fear option give none.

## ⚠ Still open (deliberately)

- Whether `item_augment_slots` deserves a rename to `item_sockets` (or `item_slots`, now that it
  holds three kinds) — considered and deferred: churn across schema, queries and frontend with no
  behaviour change.
- What is socketed in a build is a *build* choice and belongs with stored builds, not the game
  data — unchanged by this design.
