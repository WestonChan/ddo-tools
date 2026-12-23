export interface PatchNote {
  date: string
  changes: string[]
}

export const SITE_PATCH_NOTES: readonly PatchNote[] = [
  {
    date: '2026-12-23',
    changes: [
      'Name a saved filter the game data no longer has the way the applied filters do, such as Strength · Insightful',
      'Fit the item enchantment table on phone screens, so its values show without scrolling sideways',
      'Show the Enchantment heading and the Enhancement bonus type in full on narrow screens on Linux',
      'Show only the raid’s name in the Raid menu, and its pack, level, patron and drops on a card when you hover it',
      'Open an option’s card in the filter menus with the arrow keys, as hovering does',
      'Stop filter menus opening a card you can’t see when there is no room beside them',
      'Show the other name that matched your Bonuses search on the bonus’s card, such as Mighty Skills Bonus for Strength Skills',
      'Show a stat’s bonus types when your Bonuses search matched its other name, such as Spellsight for Spellcraft',
      'Open the choices for a crafting slot or augment socket in a list right under its row on the item card, and clear a pick with the × on the row',
      'Give Cost to craft its own section: the total first, then each pick with its slot, a card for its effect and its ingredients',
      'Choose between a pick’s recipes with a button that says how many there are, and see which ingredient or crafting place sets each one apart',
      'Show every way to get a crafted item on its own row under Obtained from',
      'Line up names, ingredients and values on the item card, and put the bonus type under the name on phones',
      'Keep the page still when you click away from an open menu, so the click always counts',
    ],
  },
  {
    date: '2026-12-22',
    changes: [
      'Show every option’s full name and item count in filter menus; long names wrap to a second line',
      'List only the bonus type under a stat in the Bonuses menu, and show how many items have that type on the stat’s card',
      'Show a socket’s family, crafting system and item count on a card when you hover it in the Socket menu',
      'Show a saved bonus filter’s stat and type properly after a reload, before its menu is opened',
    ],
  },
  {
    date: '2026-12-06',
    changes: [
      'Group item slots into augment sockets, crafting systems and random effects; preview each choice in its picker and clear it with Reset',
      'Show Cost to craft for your picks, with recipe alternatives, an ingredient total and notes where no cost is listed',
      'Open the named item, item list or item rule from a cost line, including Steps Obliss’ Shining Reliquary trade prices',
      'Include random effects in item filters by default; show which choices match Bonuses and Set filters',
      'Align quantities and names in every cost list and place vendor prices below item names',
      'Show crafted-item recipes under Obtained from and fold long ingredient lists',
      'Show recipe groups, outputs, granted sockets and costs on crafting-system cards, and accepted items on vendor cards',
      'Underline names that open cards and keep their focus rings clear when cards fill the screen',
      'List Cacophonic Verge and Dampened Cacophonic Verge as wands',
    ],
  },
  {
    date: '2026-12-01',
    changes: ['Avoid duplicate requests when moving between hover cards while details load'],
  },
  {
    date: '2026-11-30',
    changes: ['Load nearby item and bonus hover cards together to reduce requests while browsing'],
  },
  {
    date: '2026-11-29',
    changes: [
      'Bonuses and Set also find items that can get a bonus or set through crafting, such as a Lamordia or Green Steel socket or an upgrade option, with Include crafting options on by default',
      'Include color augments, off by default, also finds items whose colored, Sun or Moon sockets take an augment with the bonus or set',
      "Dragging a filter menu's scrollbar no longer closes the menu",
    ],
  },
  {
    date: '2026-11-28',
    changes: [
      'Keyboard focus rings in item details, hover cards, filter chips and the side menu clear the text around them and are never cut off, at desktop and phone widths',
      'A note marker such as "! Bug" sits a little after its effect name and keeps to the name\'s last word, wrapping just below it only where the two don\'t fit on one line',
      'An item lists its colour and dinosaur sockets first, always in the same order, with crafting sockets on the line below',
    ],
  },
  {
    date: '2026-11-26',
    changes: [
      'Crafting system finds the items a system upgrades in place as well as the ones it makes, such as the Nearly Finished items, and offers only the systems that find items',
      'An upgrade socket that several crafting systems shared is one Socket option per system, such as "upgrade: tier 2 (crystal cove)"',
    ],
  },
  {
    date: '2026-11-16',
    changes: [
      'A saved filter value the game data no longer has, such as a renamed pack, says so and offers to remove just that value, keeping the rest of the filter',
    ],
  },
  {
    date: '2026-11-15',
    changes: [
      'Filter items by attack ability, damage ability, material, socket and crafting system; each option shows how many items have it',
      'Pack, Raid, the two ability filters, Socket and Crafting system can match Any or All of the chosen values',
      'A weapon that can use several abilities shows them all in Attack mod and Damage mod, such as STR, DEX',
      'A saved Raid or Crafting system filter shows its name after a reload',
    ],
  },
  {
    date: '2026-11-03',
    changes: [
      "An enchantment that raises several stats reads as one line, worded as the game's tooltip, on items, augments and set bonuses",
      'A line or item the game is known to get wrong shows "! Bug", and one still waiting for an in-game check shows "? Unverified"; hover either to read why',
      'Searching Bonuses by another name the game uses, such as Spellsight, finds the bonus and shows "also: Spellsight"',
      'Picker options show their full names, shortening the grey caption beside them instead; hover a shortened caption, or arrow to its option, to read it in full',
    ],
  },
  {
    date: '2026-10-28',
    changes: [
      'Each Resources list remembers its filters, sort, set-bonus option, column widths and column order between visits; a new tab still starts with an empty search at the top of the list',
      "Changing the theme or accent no longer fails when the browser's storage is full or blocked",
      "A drop location's focus ring no longer runs into its wiki link, which sits a little further from the location's name",
    ],
  },
  {
    date: '2026-10-24',
    changes: [
      'The item list and its detail fill the screen height and scroll on their own, so reading a long detail no longer moves the list',
      'Escape in an item detail steps back one breadcrumb, and closes the detail only from the first item',
      'An item links to its wiki page beside its name in the detail and in the hover card, and a drop location sits closer to its wiki link',
      'Hover card enchantment rows line up their type and value columns, and a drop location reads "Level 25" in the same font as its label',
      'The Sets tab is gone from Resources',
    ],
  },
  {
    date: '2026-10-23',
    changes: [
      'The site opens faster: each page downloads its own code the first time you open it, showing a brief placeholder if that takes more than a second',
    ],
  },
  {
    date: '2026-10-18',
    changes: [
      "Item links read as the item's name, as /resources/items/legendary-bracers-of-the-demons-consort; old links with a number still open the item and switch to the named link",
    ],
  },
  {
    date: '2026-10-17',
    changes: [
      'An item in two sets shows both set bands in its detail and hover card, each opening on its own',
      'Vendor prices list each ingredient on its own line, as 1 × Epic Ethereal Ingot, in item detail, hover cards and vendor cards',
    ],
  },
  {
    date: '2026-10-07',
    changes: [
      'Hover cards wait for their data and open once, in their final place; moving straight from one card to the next skips the delay, and a card opened from the keyboard never covers its row',
      'The site waits briefly for its fonts before showing, so text no longer reflows when they arrive',
      'Focus rings keep clear of the text around them and sit evenly on their lettering; the source name under Obtained from has a little more room above its chest line',
      "An item's set shows only in its enchantments, as the folded set block, and hover cards always show that block",
      'An open hover card stays attached to its row when the page shifts underneath it; a pinned card stays where you pinned it',
      "A hover card opened from the keyboard sits right beside the row's name, level with the row, instead of past the end of the list",
      'Keyboard focus shows one rounded ring everywhere, clear of text and softer in dark mode; a row focused with the keyboard looks like a hovered row with a ring, and a pinned anchor looks the same as a focused one',
      "Hover cards follow the detail pane's layout: the same facts as cells, the same sections in the same order, briefer only where a card would grow too tall, and 420px wide",
      'Every "+N more" in a hover card is a Show more / Show less toggle, and augment cards show their sockets as symbols',
      'Opening an item moves focus into its detail, so Tab continues inside it; Escape takes you back to the row',
      'Closing an item with Back or Escape returns you to its row without opening a hover card; cards open on focus only when you move with Tab or the arrow keys',
      "Hover cards open in a steady place: a link's card lines up with the link, a row's card follows the pointer, and a row reached with the keyboard shows its card beside the list",
      'A tall hover card never covers what you are pointing at; it opens above when there is room and scrolls when there is none',
    ],
  },
  {
    date: '2026-10-06',
    changes: [
      'Tab stays inside a pinned hover card until you press Escape',
      'Sun, Moon and Isle of Dread augment sockets show as lettered symbols like the colour sockets; crafting, Lamordia and upgrade sockets keep their names',
      'In an open item, one Escape cancels a keyboard column move, Escape on an augment row closes its socket, and closing a socket keeps focus in the item so the next Escape closes it',
      'Item detail lists each enchantment as one line with the bonuses it grants; numbers the game derives (Riposte gives half its value to Armor Class) are marked, with how they were worked out on hover',
      'Lines that grant a group of stats, such as Charisma Skills or All Ability Scores, show as one line with the members on hover',
      'Damage that triggers on hit or on a critical shows under its enchantment, starting with Acid II',
      'The Bonuses filter offers stats, groups and named enchantments; a stat can be narrowed to one bonus type, and Any or All decides whether items need every pick',
      'Pack takes several values, and every list column sorts, including Raid and Rare',
      'The enchantment table names each line by its enchantment; the type and value stay in their own columns, and the full line shows on hover',
      'Filter items by set: pick several sets, and Any or All decides whether an item needs every one',
      'Item detail lists each drop location once; an item dropped in a quest no longer shows again as dropping anywhere in its pack',
      'Colour augment sockets show as lettered hexagons (R, B, Y, G, P, O, C) in the item title and hover card; named sockets keep their names',
    ],
  },
  {
    date: '2026-10-05',
    changes: [
      'Escape inside an open item closes it and returns to the list with the row selected; an open hover card closes first',
      'Errors say what went wrong: a connection or slow-service problem asks you to retry, while a problem only the site can fix says so and offers a prefilled bug report',
      'Named effects without a bonus type or value show a dash in those columns instead of a blank',
      'Each resource list remembers its filters, search, sort and scroll when you leave and come back, for each tab separately',
      'The item list opens sorted by ML, highest first',
      'The result count reads in the normal font with only the number monospaced',
      "A weapon's attack and damage modifiers are cells beside its damage and crit, the DR bypass sits on its own line under them, More details opens in columns, the enhancement bonus is the first row of the enchantment table with Type first, and every part of the detail lines up on one edge",
    ],
  },
  {
    date: '2026-10-04',
    changes: [
      'Clicking through several items in the list no longer stacks them in history, so Back returns to the list even after the window narrows',
      'The item breadcrumb shows every item you opened from inside the detail, and opening one already in the trail steps back to it instead of repeating it',
      'Quest levels in Obtained from read "Level" in the normal font with only the numbers monospaced',
      "An item's augment sockets read as coloured words (Yellow, Red, Blue) in its title and hover card, set bonuses start folded to one row per set that opens on click, every title fact is always shown at one size with a dash when empty, and More details opens two columns with damage-reduction bypasses on top",
      'The item list shows Raid and Rare only in their columns, without chips beside the name, and the result count sits on the Show applied line',
      "An item's Obtained from rows put the quest, its chest, Raid and Rare on the left and the level and pack › patron on the right, without chips",
      'Escape pressed right after pinning a hover card with T closes it, however quickly the keys follow',
      'Tab lands on the active row, chip, column or tab and the arrow keys move within the group, the same way everywhere; PageDown and PageUp page through a long list',
      'A list column header shows the focus ring when you tab to it and a hint of its keys (Enter sorts, Shift+arrows move, M picks up to drag)',
      'A list header is one Tab stop: Left and Right move between columns, Enter or Space sorts, Shift+Left or Shift+Right moves the column',
      'In a list, the first Escape closes the hover card and the second steps back out of the list',
      'Escape closes a hover card that opened from keyboard focus on a link or hotbar slot, without moving focus',
    ],
  },
  {
    date: '2026-10-03',
    changes: [
      'Arrow keys from the search step into the list; the focused row acts as hovered (its card opens, T pins it), Enter opens it and keeps your place, Escape steps back out; every table in the item detail works the same way, Shift+Tab mirrors Tab across the header, and Escape no longer closes the item',
      'List rows show selection and keyboard position as fills only; the accent border now means one thing, the row or link whose hover card is pinned, and pinning no longer lights up the nav',
      'Press / to jump to the item search even with an item open; arrow keys, Home, End and Enter walk the results only while the search box has focus, and Enter opens the row and leaves the search',
      "An item's key stats (damage, crit, armor or shield bonus, max Dex, enhancement) are cells at the top of its detail and hover card; the remaining details are tags behind More details, with each damage-reduction bypass its own tag",
      "An item's ML, gear slot, Raid, Rare and augment sockets sit in the title bar again; an open socket lists its augments right below the title bar",
      "The filter row follows the design: chips keep their width and show a count badge, the pickers and the ML range popover share one look, applied filters group under short labels, and the result count sits at the table's edge",
      'Gear slot, Pack and Raid take several values each, and the Enchantments picker has an Any / All switch for matching every chosen enchantment; both wait on the API deploy that accepts them',
      'Filter pickers list what you have already chosen first and drop their footer; the All switch waits until an enchantment is chosen before it changes the list',
      "The enchantment table opens in the item's own order; click a column header to sort it",
      'Item detail keeps only the key facts in view; enhancement, material, race, armor stats and the rest sit behind one More details link in the same rows as weapon details',
      'A weapon shows its damage, critical range and critical multiplier as rows at the top of its detail, with the rest of its weapon details behind a More link',
      'The row or link that opened a hover card is outlined only while that card is pinned, and keeps it after clicking inside the card',
      'The enchantment table no longer repeats an Enchantments heading above its own column header',
      'On narrow screens an item opens in place of the list; Back to items and the browser Back button return to the list where you left it',
      'Click an augment socket to see the augments that fit it, each with a hover card; red sockets include colorless and multi-color augments',
      'Hover cards for enchantments and augments show the value this item gives and any dice damage as their own rows',
      'Every Obtained from row has a hover card: adventure packs, quest chains, sagas, crafting systems, vendors and events list what they yield',
      'Item detail is one card instead of a card inside a card',
      "Filter pickers, sets and socket augment lists read the API's new paged responses in full, so no list is cut off at the first 100 rows",
      'Hover cards stay open while the pointer is on their row or link, even when you click; they close when you move away, and pinned cards still close with Escape',
      'Clicking inside a hover card closes the cards opened from it and keeps that card and the ones above it',
      "An item's set bonuses sit on a band under the enchantment table: the set name as a link, a row per tier, and the bonuses beneath, with no set description; bonus types read as plain text",
      'Drag anywhere on a list column header to move it, click it to sort, and use the grip at its edge to resize; keyboard users get a Move button per column',
      'A column header keeps its own width while you drag it instead of stretching to the column beneath',
    ],
  },
  {
    date: '2026-10-02',
    changes: [
      'An item that both drops from a quest chest and is its end reward shows one row for that quest naming the chest and End reward',
      'Item detail lists the quest chains and sagas whose end reward offers the item, with the saga reward tier and a Rare chip',
      'Item detail lists crafting stations, challenge packs, vendors, events and iconic starter gear under a section renamed Obtained from, with a Rare chip and a wiki link where one exists',
      'Legacy items show a Legacy chip next to their name in item detail',
      'Item detail lists pack-wide drops such as any end chest in an adventure pack, and quest chain and saga wiki links open their own pages',
      'Item detail no longer shows a data-source row',
      'The Bonuses filter works again: it asks the API by enchantment name, the parameter the API now expects',
      'Resources filters are one chip row: ML range, Slot, Enchantments (any of several, optionally through set bonuses), Pack, a specific Raid, Rare only and Raid only, with an applied-values row, a live result count and Clear filters',
      'Pickers are searchable: type to narrow, arrow keys to move, Enter to pick, Escape to close',
      'Search finds items by name, slot, category or adventure pack, best matches first',
      'The item list is a sortable table: click a column to sort, drag a header to reorder, drag its edge to resize, and use the arrow keys to move through rows',
      'Hover an item, enchantment, quest or set for a card with its facts; press T to pin the card and Escape to close it',
      'Item detail is a card with facts, augment slot gems, a sortable enchantment table that lists set-bonus tiers, and a legend that highlights the enchantments matching your filter',
      'Item detail opens beside the list instead of in a drawer, with a breadcrumb for items opened from a card; on narrow screens it stacks below the list',
      'The item list loads 200 rows at a time and fetches more as you scroll; sorting a column asks the API, and filter pickers load their options the first time they open',
    ],
  },
  {
    date: '2026-10-01',
    changes: [
      'New look: warm-slate surfaces, one gold accent, Source Sans 3 for text and JetBrains Mono for every number; light and dark themes both follow it',
      'The rail is the only navigation: Roster, Build and Tools groups, with the Build plan sections listed underneath while you are on that page',
      'Switch the active build from the character card at the top of the rail, pick a build to compare against from the same menu, and swap the two',
      'Warnings and Report a bug moved from the bottom bar into the rail; the bottom bar is gone',
      'The stats panel has Stats and Buffs tabs: pin stats by dragging them into groups you can name, reorder and delete, with per-stat bonus breakdowns (placeholder values until the stats engine ships); it hides below 900px',
      'Settings gained an Appearance section: Dark, Light or System theme, and five accent presets (Gold, Arcane, Moss, Rust, Violet) with full color ramps',
      'The site name is set in IM Fell DW Pica SC, and the GitHub row in the rail shows the GitHub mark',
      'Build overview has working hotbars: drag spells, SLAs, feats and item clickies from the pools onto slots, rename or add bars, hover a slot for its stat block, and add items with active abilities from the picker (sample data until the build engine ships)',
      'The Characters view lists characters and planned lives as click-to-activate rows that show which build is active and which is being compared',
      'The Resources list is a ledger with a double-rule header; item detail shows the Add to compare, Compare in Gear and Add to farm list actions ahead of their phases',
      'The landing page leads with four entry tiles; the Characters tile shows your active build',
      'Build plan, Build overview, Gear, Damage calc, Farm checklist and Settings show their planned layout as wireframe sections',
      'Keyboard focus shows a gold outline on every control, including the character and life rows, which are now real buttons',
    ],
  },
  {
    date: '2026-09-30',
    changes: [
      'Name the chest an item drops from next to each quest, such as End chest or Optional chest',
      'Picking an augment in a crafting or Sun/Moon socket lists the first three quests it drops in, with the chest and a Rare chip',
    ],
  },
  {
    date: '2026-09-29',
    changes: [
      'The Stats filter menu sits flat on the page like the rest of the UI, without a drop shadow',
      'Show what each augment in a crafting or Sun/Moon socket costs to craft, one line per recipe with its tier, system and ingredients',
      'Item detail marks items read from DDO Wiki because DDOBuilderV2 does not have them yet, with a Source row linking the wiki page',
    ],
  },
  {
    date: '2026-09-27',
    changes: [
      "Game data now comes from Maetrim's DDOBuilderV2 data files through a public API instead of a database downloaded into the browser, so the site loads without a multi-megabyte fetch and updates weekly",
      'The site moved to Vercel at the root path; old links under /ddo-tools/ no longer resolve',
      'Item detail shows the enhancement bonus, set name, clickies, and drop location for items without a linked quest',
      'Bring back the "Rare only" filter and the Rare chip on item rows and on the quests an item drops from as rare loot',
    ],
  },
  {
    date: '2026-08-03',
    changes: [
      "Recover ~2,400 missing augment slots: crafting-slot families (Lamordia, Isle of Dread, Slaver's) were dropped entirely, and Purple/Sun/Moon slots were undercounted",
      "Crafting and Sun/Moon slots in item detail now expand to list the augments that fit them, with each augment's bonuses and minimum level",
      'Sun and Moon augment slots get their gem colors instead of rendering gray',
      'Old epic items now show their "Upgradeable Augment" (Primary/Secondary) upgrade instead of a raw template name',
      '37 more augments show their bonuses — a scraper guard had been skipping every already-stored augment',
    ],
  },
  {
    date: '2026-07-30',
    changes: [
      'Weapons, armor and shields now show their "+N Enhancement Bonus" — it was missing from every item on the site, and is a weapon\'s most basic stat',
      'Spellcasting implements now show their Implement bonus to Universal Spell Power, and orbs their Orb Bonus',
      'Masterwork items are now marked as such, instead of showing nothing',
      'Cursed items keep the minus on their enhancement penalty',
    ],
  },
  {
    date: '2026-07-29',
    changes: [
      'The "Rare only" filter in the item list now works — it had been silently matching nothing, and finds 139 rare-loot items',
      'Item detail now marks which drop locations are rare loot, using the same Rare chip as the item list',
      'Fix seven items whose names showed only a level suffix, such as "(level 12)" instead of "Crystallized Eternity (level 12)"',
      'Item names and icons no longer show raw HTML escapes like "Admiral&#39;s Gloves"',
      'Enchantment rows now show readable descriptions instead of raw wiki markup, and named enchantments explain what they actually do',
      'Enchantment type labels now show the bonus type (Insightful, Legendary) where they previously showed a stray number',
      'Spell saving-throw bonuses are no longer mislabelled as Spell Resistance — two different game mechanics that had been merged',
      'Bonuses with a penalty now read "-2" instead of "+-2"',
    ],
  },
  {
    date: '2026-07-28',
    changes: [
      'Fix the Settings accent swatch not showing as selected after a page reload, on a first visit, or when an older accent color was saved',
    ],
  },
  {
    date: '2026-07-27',
    changes: [
      'Add a landing-page footer with the site version, last-update date, and a GitHub link',
      'Publish the project under the MIT license, with credits and a fan-project disclaimer in the README',
    ],
  },
  {
    date: '2026-07-26',
    changes: [
      'Confirmation dialogs now close on Escape or a backdrop click, announce their title to screen readers, and hand focus back where you left off',
      'Press Enter to confirm a dialog — from the typed-confirmation field once the phrase matches, or directly when no typing is required',
      'Applying a planned build now asks you to type "Apply" instead of the full build description',
      'Render line breaks in confirmation messages instead of collapsing them into one paragraph',
      'Keep Tab inside open dialogs and the item detail drawer instead of letting it walk out into the page behind',
      'Close the phone fullscreen nav with Escape; the page behind it is disabled while it is open',
      'Unify overlay styling: consistent backdrop dim and a flat hairline drawer edge in place of the shadow',
    ],
  },
  {
    date: '2026-07-25',
    changes: [
      'New Resources browser: search and filter every item in the database, with a detail drawer for stats, enchantments, and drop sources',
      'Replaces Debug in the nav bar',
      'Filter items by slot, adventure pack, minimum level range, boosted stat, and rare/raid-only',
      'Open any wiki page in a reusable side-by-side compare window — DDO Wiki added bot protection that blocks embedding',
      "Fix the Raid filter missing most raids, including Master Artificer, Curse of Strahd, Titan, Ascension Chamber, and Reaver's Fate",
      'Raid loot is now recorded in the game database rather than matched against a hardcoded quest list',
      'Add Fire Over Morgrave, Relentless, Hunt or Be Hunted, and Green Steel altar items to the Raid filter; stop tagging Reign of Madness (a story arc) as a raid',
      'Fix negative item bonuses displaying as "+-2" instead of "-2"',
      'Picker rows are now keyboard-navigable, and the detail drawer takes focus when it opens',
      'Fix the "/" search shortcut and Escape-to-close not firing when arriving from the nav bar or a shared link',
      'Collapse the nav bar on load at any width below 900px, matching the resize behavior',
      'Detect a stale cached game database at load and refresh it automatically instead of crashing the Resources view',
    ],
  },
  {
    date: '2026-04-28',
    changes: [
      'Add Sentry error capture with session replay (when DSN configured)',
      'Per-view database loading: Settings, Characters, and Landing render instantly',
      'Real 404 page with go-home and report-broken-link actions',
      'Bottom-bar "Report a bug" button next to the warnings indicator',
      'Categorized DB-load errors with Retry and Clear-Cached-Data buttons',
    ],
  },
  {
    date: '2026-04-26',
    changes: [
      'Add landing page with active character card and patch notes',
      'Make the nav bar brand a home link with an ampersand mark',
      'Add an ampersand favicon',
    ],
  },
  {
    date: '2026-04-22',
    changes: [
      'Tighten router types and reduce migration boilerplate',
      'Fix click-propagation and timer-leak bugs in nav chrome',
      'Make past life pip fills transparent so they composite over hover bg',
    ],
  },
  {
    date: '2026-04-21',
    changes: [
      'Migrate routing from custom hook to TanStack Router',
      'Remove navigation from bottom bar build info',
    ],
  },
  {
    date: '2026-04-18',
    changes: [
      'Enable explicit function return types across src/ and e2e/',
      'Tokenize z-index and border-radius across CSS',
      'Consolidate hand-rolled hovers onto a single .hoverable class',
    ],
  },
  {
    date: '2026-04-15',
    changes: ['Consolidate theme tokens via color-mix and transparent overlays'],
  },
  {
    date: '2026-04-14',
    changes: [
      'Rename project from DDO Build Planner to DDO Tools',
      'Adopt Tailwind type scale and spacing scale as CSS tokens',
      'Align accent default with Gold and flatten background',
      'Flush panel surfaces with page background',
    ],
  },
]
