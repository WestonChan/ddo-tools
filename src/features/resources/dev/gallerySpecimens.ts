import { GALLERY_CARDS, GALLERY_REFERENCES, type GalleryReference } from './galleryReferences'
import { EMPTY_ITEM_FILTERS, type ItemListFilters } from '../queries/itemList'
import type { CopyProblem } from '../../../lib/browserCopy/copyProblems'
import type { Slug, ApiQueryParameters } from '../../../lib/api'
import type { ItemMatch } from '../queries/items'
import type { SourceDetail } from '../queries/sources'
import {
  gallerySlug,
  galleryItemBySlug,
  GALLERY_AUGMENTS,
  GALLERY_FAILED_SET_OPTION,
  GALLERY_CHOICE_SHAPES_ITEM,
  GALLERY_CHOICE_SHAPES_PICKS,
  GALLERY_FILLED_SOCKET_PICKS,
  GALLERY_KEEPER_PICKS,
  GALLERY_SEVERAL_RECIPES_ITEM,
  GALLERY_SEVERAL_RECIPES_PICKS,
  GALLERY_SOCKET_MATCHES,
  GALLERY_SLOT_EXAMPLES,
  GALLERY_SETS,
} from './galleryItems'
import { GALLERY_FACTS_ROWS, type GalleryFactsRow } from './galleryFacts'
import { GALLERY_FOLD_SPECIMENS, type GalleryFoldSpecimenDefinition } from './galleryFolds'
import type { SocketPicks } from '../components/detail/socketPicks'
import type { ComponentGallerySectionId } from './componentGallerySections'
import type { CostLineTarget } from '../components/detail/costLineTargets'
import type { ItemDefinitionState } from '../components/detail/itemDefinitionStatus'

export type GalleryItemState = 'loading' | 'unavailable' | 'item-error'

export interface GalleryItemSpecimen {
  section: Exclude<
    ComponentGallerySectionId,
    'filters' | 'facts' | 'source-cards' | 'references' | 'cards'
  >
  title: string
  branch: string
  itemSlug: Slug | null
  itemMatch?: ItemMatch | null
  matchParameters?: ApiQueryParameters
  socketPicks?: SocketPicks
  state?: GalleryItemState
}

export type GallerySpecimen =
  | GalleryItemSpecimen
  | { section: 'header'; kind: 'card-keys'; title: string; branch: string }
  | GalleryFactsRow
  | GalleryReference
  | (typeof GALLERY_CARDS)[number]
  | GalleryFoldSpecimenDefinition
  | {
      section: 'folds'
      kind: 'scrolled-enchantments'
      title: string
      branch: string
      scrolledItemSlug: Slug
    }
  | {
      section: 'status'
      kind: 'copy-problem'
      title: string
      branch: string
      problem: CopyProblem
      wasReported: boolean
    }
  | {
      section: 'status'
      kind: 'item-definition-status'
      title: string
      branch: string
      target: Exclude<CostLineTarget, 'item'>
      state: ItemDefinitionState
    }
  | {
      section: 'source-cards'
      kind: 'source-card'
      title: string
      branch: string
      source: Pick<SourceDetail, 'kind' | 'slug' | 'name'>
    }
  | {
      section: 'filters'
      kind: 'item-filters'
      title: string
      branch: string
      filters: ItemListFilters
      rejectedValue?: { parameter: string; value: string }
    }

export const GALLERY_SECTION_SUBTITLES: Record<ComponentGallerySectionId, string> = {
  filters: 'every chip, option vocabulary, match mode and applied value',
  facts: 'facts in a row, a thin line between each pair, and no line where a row wraps',
  folds: 'the line of a cut list opens and closes it, keeps its place, and stays in view',
  header: 'kicker, name, wiki link, chips, facts, description',
  weapons: 'dice, crit, modifiers, damage reduction bypasses',
  armor: 'armor, shield and other items',
  enchantments: 'every kind of enchantment row, and the filter highlight',
  sets: 'set bands, tiers, two sets on one item',
  augments: 'augment sockets, crafting slots and random effects, their choices and costs',
  sources: 'every way an item is obtained',
  'source-cards': 'accepted items, recipe outputs and every kind of cost',
  clickies: 'display under review',
  status: 'loading, missing and failed',
  cards: 'the same reference in the pane and tooltip',
  references: 'the card each kind of name opens',
}

const defenseSlot = galleryItemBySlug(gallerySlug('filled-sockets')).craftingSlots.find(
  (slot) => slot.sortOrder === 3,
)!
const defenseOption = defenseSlot.options[0]

const artifactMatches = {
  effects: [],
  sets: [],
  setTiers: [],
  effectNames: [],
  augmentSockets: [],
  randomEffects: [],
  craftingSlots: [],
}

export const GALLERY_SPECIMENS: readonly GallerySpecimen[] = [
  ...GALLERY_SLOT_EXAMPLES.map((example) => ({
    section: 'augments' as const,
    title: example.title,
    branch: example.branch,
    itemSlug: example.item.slug,
    socketPicks: example.socketPicks,
    matchParameters: example.matchParameters,
  })),
  {
    section: 'filters',
    kind: 'item-filters',
    title: 'Every chip',
    branch:
      'Search Raid for “gallery raid” to mark both words. Expand Strength in Bonuses to see nested labels and captions.',
    filters: EMPTY_ITEM_FILTERS,
  },
  {
    section: 'filters',
    kind: 'item-filters',
    title: 'Applied with match modes',
    branch:
      'Two attack abilities in Any mode, two sockets in All mode, and stored Raid and Crafting system slugs labelled from seeded vocabularies; expand applied values to see the groups',
    filters: {
      ...EMPTY_ITEM_FILTERS,
      attackAbility: ['Strength', 'Dexterity'],
      socket: ['red', 'blue'],
      socketMatch: 'all',
      raid: [gallerySlug('raid')],
      craftingSystem: [gallerySlug('thunder-forged')],
    },
  },
  {
    section: 'filters',
    kind: 'item-filters',
    title: 'Applied bonus filters',
    branch:
      'Expand applied values: the longest stat with its type, a whole stat that has types, one that has none, and a named effect',
    filters: {
      ...EMPTY_ITEM_FILTERS,
      bonuses: ['Hireling Physical Resistance Rating:Stacking', 'Strength', 'Dexterity', 'Vorpal'],
    },
  },
  {
    section: 'filters',
    kind: 'item-filters',
    title: 'Rejected saved value',
    branch: 'Remove the renamed pack from the saved filter while keeping Sharn selected',
    filters: { ...EMPTY_ITEM_FILTERS, pack: ['Renamed pack', 'Sharn'] },
    rejectedValue: { parameter: 'pack', value: 'Renamed pack' },
  },
  ...GALLERY_FACTS_ROWS,
  {
    section: 'folds',
    title: 'Largest folds of an item',
    branch:
      'A 639-character description, extra stats, 13 enchantments with a note and a calculated value among them, four sources, a recipe of eight lines and a Total: each opens from its own line',
    itemSlug: gallerySlug('largest-folds'),
    socketPicks: GALLERY_KEEPER_PICKS,
  },
  ...GALLERY_FOLD_SPECIMENS,
  {
    section: 'folds',
    kind: 'scrolled-enchantments',
    title: 'Enchantments in a scrolled card',
    branch: '13 enchantments, open; the line of the table stays at the top while its rows scroll',
    scrolledItemSlug: gallerySlug('largest-folds'),
  },
  {
    section: 'enchantments',
    title: 'Game-bug notes',
    branch:
      'A Bug marker on its affected line, an unchanged neighbour, and an entity chip for a removed bonus; both hints show the intended value',
    itemSlug: gallerySlug('game-bug-note'),
  },
  {
    section: 'enchantments',
    title: 'Unverified notes',
    branch:
      'An Unverified line and entity chip; hover Elemental Resistance to see the effect’s own note chip, with its assumed value',
    itemSlug: gallerySlug('unverified-note'),
  },
  {
    section: 'enchantments',
    title: 'Noted damage lines',
    branch:
      'One marker and two markers on damage effects, with room for their rings before the first damage line in the pane and tooltip',
    itemSlug: gallerySlug('noted-damage'),
    itemMatch: {
      ...artifactMatches,
      reasons: [],
      search: { ...artifactMatches, words: ['artifact'], fields: ['/is_minor_artifact'] },
    },
  },
  {
    section: 'header',
    kind: 'card-keys',
    title: 'Hover card keys',
    branch: 'Hovering, pinned with a wiki page and pinned without one',
  },
  {
    section: 'header',
    title: 'Legacy, craftable, raid and rare',
    branch:
      'Legacy and Craftable chips, Raid and Rare facts, a long description with Show more in the tooltip, two augment sockets',
    itemSlug: gallerySlug('legacy-craftable-ring'),
  },
  {
    section: 'header',
    title: 'Bare item',
    branch: 'No description, wiki page, minimum level or sources: every fact shows its empty dash',
    itemSlug: gallerySlug('plain-trinket'),
  },
  {
    section: 'weapons',
    title: 'One-handed, numeric critical',
    branch:
      'Damage with enhancement, threat range and multiplier from numbers, an attack mod of two abilities beside a damage mod of one, material, damage reduction bypasses',
    itemSlug: gallerySlug('longsword'),
  },
  {
    section: 'weapons',
    title: 'Two-handed, critical from text',
    branch:
      'Multiplied dice, threat range and multiplier parsed from the critical text, one ability modifier',
    itemSlug: gallerySlug('greataxe'),
  },
  {
    section: 'weapons',
    title: 'Unparseable critical',
    branch: 'No dice, critical shown as plain text, missing proficiency and handedness',
    itemSlug: gallerySlug('odd-weapon'),
  },
  {
    section: 'armor',
    title: 'Shield',
    branch: 'Shield bonus and max Dex as primary stats, spell failure and check penalty as extras',
    itemSlug: gallerySlug('tower-shield'),
  },
  {
    section: 'armor',
    title: 'Body armor',
    branch: 'Armor bonus, damage reduction, material and required race',
    itemSlug: gallerySlug('plate'),
  },
  {
    section: 'armor',
    title: 'Neither armor nor weapon',
    branch: 'Only material and race as stats',
    itemSlug: gallerySlug('cloak'),
  },
  {
    section: 'enchantments',
    title: 'Search and Bonuses together',
    branch:
      'Search marks in the title, description, note, hidden stats, enchantments, picker, source and folded cost. Strength matches both ways.',
    itemSlug: gallerySlug('largest-folds'),
    matchParameters: { bonus: ['Strength'] },
    itemMatch: {
      effects: [5],
      sets: [],
      setTiers: [],
      augmentSockets: [],
      randomEffects: [],
      craftingSlots: [],
      effectNames: [],
      reasons: [],
      search: {
        effectNames: [],
        words: ['keeper', 'sunset', 'adamantine', 'observed', 'strength', 'forge', 'greataxe'],
        fields: [
          '/name',
          '/description',
          '/material',
          '/weapon/dr_bypass/0',
          '/sources/3/name',
          '/sources/3/recipes/0/cost/0/name',
        ],
        effects: [0, 5],
        sets: [],
        setTiers: [],
        augmentSockets: [],
        randomEffects: [],
        craftingSlots: galleryItemBySlug(gallerySlug('largest-folds')).craftingSlots.map(
          (slot) => ({
            words: ['keeper'],
            sortOrder: slot.sortOrder,
            count: 1,
            first: {
              matchingNames: [],
              kind: 'option',
              optionSetSlug: slot.optionSetSlug!,
              position: 0,
              name: slot.options[0].name,
            },
          }),
        ),
      },
    },
  },
  {
    section: 'enchantments',
    title: 'Every enchantment shape',
    branch:
      'Enhancement row, plain, tiered, damage, two values, calculated, grouped, untyped and described rows; more than five rows in the tooltip',
    itemSlug: gallerySlug('enchanted-ring'),
  },
  {
    section: 'enchantments',
    title: 'Bonuses filter active',
    branch: 'The Bonuses filter marks the requested words',
    itemSlug: gallerySlug('enchanted-ring'),
    matchParameters: { bonus: ['Constitution', 'Cold Spell Power'] },
    itemMatch: {
      effects: [0, 5],
      sets: [],
      setTiers: [],
      effectNames: [
        { kind: 'effect', position: 0, matchingNames: [] },
        { kind: 'effect', position: 5, matchingNames: ['Cold Spell Power'] },
      ],
      reasons: [
        {
          source: { kind: 'effect', position: 0 },
          text: 'Constitution',
          words: [],
          matchingNames: [],
          filters: [{ filter: 'bonus', value: 'Constitution' }],
        },
        {
          source: { kind: 'effect', position: 5 },
          text: 'Spell Power',
          words: [],
          matchingNames: ['Cold Spell Power'],
          filters: [{ filter: 'bonus', value: 'Cold Spell Power' }],
        },
      ],
      search: null,
      augmentSockets: [],
      craftingSlots: [],
      randomEffects: [],
    },
  },
  {
    section: 'sets',
    title: 'Two sets',
    branch: 'Two set bands, each opening to its tiers; set hover card lists its pieces',
    itemSlug: gallerySlug('stormforged-helm'),
  },
  {
    section: 'sets',
    title: 'One set',
    branch: 'A single set band with two tiers',
    itemSlug: gallerySlug('stormforged-gauntlets'),
  },
  {
    section: 'sets',
    title: 'Set tier notes',
    branch:
      'Open the set band to find an Unverified tier line; its set hover card shows the same marker',
    itemSlug: gallerySlug('stormforged-gauntlets'),
  },
  {
    section: 'sets',
    title: 'Set failed to load',
    branch: 'The item shows, its set bands are missing, and a set error notice replaces them',
    itemSlug: gallerySlug('moonstone-gauntlets'),
    socketPicks: new Map([
      [
        'socket-0',
        { kind: 'option', position: 0, option: GALLERY_FAILED_SET_OPTION, recipePosition: 0 },
      ],
    ]),
  },
  {
    section: 'augments',
    title: 'Filled socket choices',
    branch:
      'Choices, a granted socket, an empty option set and Cost to craft with a no-cost note; recipe alternatives have different lengths and a wrapped ingredient; the crafted gem’s name opens its card; Reset clears the preview in both cards',
    itemSlug: gallerySlug('filled-sockets'),
    socketPicks: GALLERY_FILLED_SOCKET_PICKS,
  },
  {
    section: 'augments',
    title: 'Every choice shape',
    branch:
      'The cards and lists show a 98-character option name, a Green Steel augment with three effects and two sets, and options with one line, several lines, a missing type or value, a set alone or no lines',
    itemSlug: GALLERY_CHOICE_SHAPES_ITEM.slug,
    socketPicks: GALLERY_CHOICE_SHAPES_PICKS,
  },
  {
    section: 'augments',
    title: 'Several recipes on every pick',
    branch:
      'Three picks with two recipes each: the lists tell recipes apart by an ingredient, by place and by quantity, no name opens a card, only the second says where it is made, and no recipe moves the rest of the card',
    itemSlug: GALLERY_SEVERAL_RECIPES_ITEM.slug,
    socketPicks: GALLERY_SEVERAL_RECIPES_PICKS,
  },
  {
    section: 'augments',
    title: 'Sockets matching Bonuses',
    branch: 'Matching words on the item and in empty socket descriptions',
    itemSlug: gallerySlug('filled-sockets'),
    matchParameters: { bonus: ['Constitution', 'Strength'], include_crafting: true },
    itemMatch: GALLERY_SOCKET_MATCHES.bonus,
  },
  {
    section: 'augments',
    title: 'Sockets matching Set',
    branch: 'A crafting socket can take an augment granting the selected set',
    itemSlug: gallerySlug('filled-sockets'),
    matchParameters: { set: ['Gallery Set'], include_crafting: true },
    itemMatch: GALLERY_SOCKET_MATCHES.set,
  },
  {
    section: 'augments',
    title: 'Picked choice matching Bonuses and Set',
    branch:
      'The picked set bonus matches both filters, and both lines of the Defense choice match Bonuses',
    itemSlug: gallerySlug('filled-sockets'),
    socketPicks: GALLERY_FILLED_SOCKET_PICKS,
    matchParameters: {
      set: [GALLERY_SETS[0].name],
      bonus: [
        GALLERY_SETS[0].tiers[0].effects[0].name,
        ...defenseOption.effects.map((effect) => effect.name),
      ],
      include_crafting: true,
      include_set_bonuses: true,
    },
    itemMatch: {
      ...GALLERY_SOCKET_MATCHES.set,
      craftingSlots: [
        ...GALLERY_SOCKET_MATCHES.set.craftingSlots.map((slot) => ({
          ...slot,
          first: {
            ...slot.first,
            matchingNames: [GALLERY_SETS[0].tiers[0].effects[0].name],
            matched: {
              ...slot.first.matched,
              setTiers: [
                {
                  setSlug: GALLERY_SETS[0].slug,
                  tier: GALLERY_SETS[0].tiers[0].equippedCount,
                  effects: [0],
                },
              ],
            },
          },
        })),
        {
          sortOrder: defenseSlot.sortOrder,
          count: 1,
          first: {
            kind: 'option',
            name: defenseOption.name,
            matchingNames: defenseOption.effects.map((effect) => effect.name),
            optionSetSlug: defenseSlot.optionSetSlug!,
            position: 0,
            matched: {
              effects: defenseOption.effects.map((_, index) => index),
              sets: [],
              setTiers: [],
            },
          },
        },
      ],
    },
  },
  {
    section: 'augments',
    title: 'Color socket matching enabled',
    branch: 'A color socket matches only with Include color augments enabled',
    itemSlug: gallerySlug('filled-sockets'),
    matchParameters: { bonus: ['Spot'], include_color_augments: true },
    itemMatch: GALLERY_SOCKET_MATCHES.color,
  },
  {
    section: 'augments',
    title: 'Color socket matching disabled',
    branch: 'The same color socket has no match with Include color augments disabled',
    itemSlug: gallerySlug('filled-sockets'),
    matchParameters: { bonus: ['Spot'], include_color_augments: false },
    itemMatch: null,
  },
  {
    section: 'augments',
    title: 'Colour and crafting slots',
    branch:
      'Colour sockets and crafting slots, including Sun, Moon, Dinosaur Bone and Lamordia, in their own segments',
    itemSlug: gallerySlug('socketed-bracers'),
  },
  {
    section: 'augments',
    title: 'Socket order',
    branch:
      'Colour sockets use their fixed order; crafting slots retain the served order within each system',
    itemSlug: gallerySlug('unordered-sockets'),
  },
  {
    section: 'augments',
    title: 'Augment notes',
    branch:
      'The filled blue socket opens its Unverified Skill Gem card with an entity chip and a Bug marker on its Spot line',
    itemSlug: gallerySlug('noted-augment'),
    socketPicks: new Map([
      ['socket-0', { kind: 'augment', augment: GALLERY_AUGMENTS[0], recipePosition: 0 }],
    ]),
  },
  {
    section: 'sources',
    title: 'Quests',
    branch:
      'Patron and pack, raid with heroic and epic levels, rare, free to play, end reward and chests',
    itemSlug: gallerySlug('quest-drops'),
  },
  {
    section: 'sources',
    title: 'Chains, sagas and adventure packs',
    branch: 'Chain end reward, saga tier, adventure pack with chest and Rare',
    itemSlug: gallerySlug('chains-and-sagas'),
  },
  {
    section: 'sources',
    title: 'Vendor, crafting, challenge, event and starter',
    branch:
      'Vendor with location and currency, ingredient, item-list and item-rule prices, linked names with and without descenders, crafting system, challenge pack and starter hints, event',
    itemSlug: gallerySlug('vendor-and-crafted'),
  },
  {
    section: 'sources',
    title: 'Plain prices',
    branch: 'Ingredient and currency names without card links',
    itemSlug: gallerySlug('plain-costs'),
  },
  {
    section: 'sources',
    title: 'Folded three-line price',
    branch: 'Three ingredients stay folded until Show; Show less folds them again',
    itemSlug: gallerySlug('three-line-price'),
  },
  {
    section: 'sources',
    title: 'Mixed prices and wrapped names',
    branch: 'Quantities 1, 10, 400 and 2500, with a long plain name and a long linked name',
    itemSlug: gallerySlug('mixed-costs'),
  },
  {
    section: 'sources',
    title: 'Crafted item cost',
    branch: 'One recipe with one cost line',
    itemSlug: gallerySlug('crafted-one-line'),
  },
  {
    section: 'sources',
    title: 'Folded recipe cost',
    branch: 'A recipe with more than two lines is folded',
    itemSlug: gallerySlug('crafted-folded'),
  },
  {
    section: 'sources',
    title: 'Merged recipe costs',
    branch: 'Two recipes with the same cost show one list',
    itemSlug: gallerySlug('crafted-merged'),
  },
  {
    section: 'sources',
    title: 'Alternative recipe costs',
    branch: 'Each distinct cost has its own source row',
    itemSlug: gallerySlug('crafted-alternatives'),
  },
  {
    section: 'sources',
    title: 'Crafting reason',
    branch: 'The served reason appears in place of a cost, below the Crafted at subtitle',
    itemSlug: gallerySlug('crafted-reason'),
  },
  {
    section: 'sources',
    title: 'Consumed crafted outputs',
    branch: 'A recipe that consumes two crafted outputs with no named cost',
    itemSlug: gallerySlug('crafted-consumed'),
  },
  {
    section: 'sources',
    title: 'Drop location text only',
    branch: 'No structured source: the free-text drop location stands in',
    itemSlug: gallerySlug('drop-location-only'),
  },
  {
    section: 'source-cards',
    kind: 'source-card',
    title: 'Vendor accepted items',
    branch:
      'Item lists and rules open from Accepted items, including a long name that wraps; prices inside item buttons remain text',
    source: { kind: 'vendor', slug: gallerySlug('gallery-merchant'), name: 'Raam Lukress' },
  },
  {
    section: 'source-cards',
    kind: 'source-card',
    title: 'Recipe outputs and costs',
    branch:
      'Quantities 1, 10, 400 and 2500 with wrapped names, linked names with and without descenders, every heading, Makes, Adds and cost variant, five outputs and seven choices of one item behind a fold, every cost kind, and rules with one condition, alternatives or acceptance of any item; expand the tooltip for consumed outputs and the unrestricted rule',
    source: { kind: 'craftingSystem', slug: gallerySlug('gallery-forge'), name: 'Gallery Forge' },
  },
  {
    section: 'source-cards',
    kind: 'source-card',
    title: 'Items with chest text',
    branch:
      'The longest real chest text under a long and a short item name, a short one beside a name or under it, and an item with none; no name is cut',
    source: {
      kind: 'adventurePack',
      slug: gallerySlug('gallery-chest-pack'),
      name: 'Gallery Chest Pack',
    },
  },
  {
    section: 'clickies',
    title: 'Clickies',
    branch: 'Multi-line description, a one-line description, no description',
    itemSlug: gallerySlug('clickies'),
  },
  {
    section: 'status',
    title: 'Loading',
    branch: 'The item has not arrived yet',
    itemSlug: null,
    state: 'loading',
  },
  {
    section: 'status',
    title: 'Unavailable',
    branch: 'The item query settled with nothing',
    itemSlug: null,
    state: 'unavailable',
  },
  {
    section: 'status',
    title: 'Request failed',
    branch: 'The item request failed, with a retry control',
    itemSlug: null,
    state: 'item-error',
  },
  {
    section: 'status',
    kind: 'item-definition-status',
    title: 'Loading item list',
    branch: 'The list owner has not arrived yet',
    target: 'itemList',
    state: 'loading',
  },
  {
    section: 'status',
    kind: 'item-definition-status',
    title: 'Unavailable item list',
    branch: 'The owner does not serve this list',
    target: 'itemList',
    state: 'unavailable',
  },
  {
    section: 'status',
    kind: 'item-definition-status',
    title: 'Failed item list',
    branch: 'The list owner request failed, with Retry',
    target: 'itemList',
    state: 'failed',
  },
  {
    section: 'status',
    kind: 'item-definition-status',
    title: 'Loading item rule',
    branch: 'The rule owner has not arrived yet',
    target: 'itemRule',
    state: 'loading',
  },
  {
    section: 'status',
    kind: 'item-definition-status',
    title: 'Unavailable item rule',
    branch: 'The owner does not serve this rule',
    target: 'itemRule',
    state: 'unavailable',
  },
  {
    section: 'status',
    kind: 'item-definition-status',
    title: 'Failed item rule',
    branch: 'The rule owner request failed, with Retry',
    target: 'itemRule',
    state: 'failed',
  },
  {
    section: 'status',
    kind: 'copy-problem',
    title: 'Game data download failed',
    branch: 'The connection failed before the download finished',
    problem: 'download-stopped',
    wasReported: false,
  },
  {
    section: 'status',
    kind: 'copy-problem',
    title: 'Game data stopped working, report sent',
    branch: 'The automatic report arrived',
    problem: 'worker-stopped',
    wasReported: true,
  },
  {
    section: 'status',
    kind: 'copy-problem',
    title: 'Game data stopped working, report unconfirmed',
    branch: 'The visitor can report the problem',
    problem: 'worker-stopped',
    wasReported: false,
  },
  {
    section: 'status',
    kind: 'copy-problem',
    title: 'Repeated page closures',
    branch: 'The browser closed the page twice while loading game data',
    problem: 'page-was-closed',
    wasReported: false,
  },
  {
    section: 'status',
    kind: 'copy-problem',
    title: 'Site update',
    branch: 'The page needs a reload to read the published data',
    problem: 'other-answer-shapes',
    wasReported: false,
  },
  {
    section: 'status',
    kind: 'copy-problem',
    title: 'Unsupported browser',
    branch: 'The browser lacks a feature needed to open game data',
    problem: 'unsupported-browser',
    wasReported: false,
  },
  ...GALLERY_CARDS,
  ...GALLERY_REFERENCES,
]
