import {
  itemSlots,
  itemSlotCollections,
  toItem,
  toAugmentDetail,
  toAugmentSummary,
  toSlotOption,
  type AugmentDetail,
  type Effect,
  type EffectBonus,
  type EffectDamage,
  type Item,
  type ItemMatch,
  type ItemArmorStats,
  type ItemSlot,
  type SlotOption,
  type ItemSource,
  type ItemWeaponStats,
  type LootQuest,
} from '../queries/items'

import type { Recipe } from '../queries/recipes'
import { createCostLine, type CostLine } from '../../../lib/costLine'
import {
  slugFromPathSegment,
  type Slug,
  type ApiItemDetail,
  type ApiAugmentDetail,
  type ApiAugment,
  type ApiSetDetail,
  type ApiOptionRow,
  type ApiQueryParameters,
} from '../../../lib/api'
import chimeCapture from '../queries/fixtures/item-epic-blasting-chime.json'
import dinosaurCapture from '../queries/fixtures/item-dinosaur-bone-belt.json'
import cloakCapture from '../queries/fixtures/item-prismatic-cloak-blue-level-26.json'
import legacyCapture from '../queries/fixtures/item-3-combustion-scorched-bastard-sword.json'
import titanCapture from '../queries/fixtures/item-titan-control-matrix.json'
import clawCapture from '../queries/fixtures/augment-claw-spell-penetration.json'
import chimeMatchCapture from '../queries/fixtures/options-vaults-blasting-chime-sonic.json'
import type { SocketChoice } from '../queries/socketChoices'

import type { Note, NoteKind } from '../queries/notes'
import tierOne from '../queries/fixtures/augments-legendary-greensteel-equipment-tier-one.json'
import tierTwo from '../queries/fixtures/augments-legendary-greensteel-equipment-tier-two.json'
import tierThree from '../queries/fixtures/augments-legendary-greensteel-equipment-tier-three.json'
import escalation from '../queries/fixtures/set-escalation.json'
import ethereal from '../queries/fixtures/set-ethereal.json'
import { toSetDetail, type SetDetail } from '../queries/sets'
import type { QuestDetail } from '../queries/quests'
import type { VendorOffers, SourceItem, SourceAugment } from '../queries/placeLoot'
import type { SourceDetail, ItemListDefinition, ItemRuleDefinition } from '../queries/sources'
import type { SocketPicks, SocketPick } from '../components/detail/socketPicks'
export function gallerySlug(text: string): Slug {
  const slug = slugFromPathSegment(`gallery-${text}`)
  if (slug === null) throw new Error(`Invalid gallery slug: ${text}`)
  return slug
}
function galleryItem(slugText: string, name: string, overrides: Partial<Item> = {}): Item {
  return {
    notes: [],
    slug: gallerySlug(slugText),
    name,
    equipmentSlot: 'Trinket',
    category: 'Trinket',
    type: null,
    minimumLevel: 20,
    enhancementBonus: null,
    material: null,
    requiredRace: null,
    description: null,
    dropLocation: null,
    sets: [],
    canAcceptSentience: false,
    isMinorArtifact: false,
    wikiUrl: `https://ddowiki.com/page/Item:${name.replaceAll(' ', '_')}`,
    isLegacy: false,
    weaponStats: null,
    armorStats: null,
    ...itemSlotCollections([]),
    modifiers: [],
    effects: [],
    clickies: [],
    quests: [],
    questChains: [],
    sagas: [],
    adventurePackDrops: [],
    sourcesBeyondQuests: [],
    ...overrides,
  }
}
function galleryEffect(
  slugText: string,
  name: string,
  bonusType: string | null,
  value: number | null,
  sortOrder: number,
  overrides: Partial<Effect> = {},
): Effect {
  return {
    notes: [],
    slug: gallerySlug(slugText),
    name,
    verboseName: name,
    description: null,
    bonusType,
    value,
    value2: null,
    tier: null,
    bonuses: [],
    damage: [],
    sortOrder,
    ...overrides,
  }
}
function effectBonus(
  statName: string,
  bonusType: string,
  value: number,
  overrides: Partial<EffectBonus> = {},
): EffectBonus {
  return {
    statName,
    statSlug: gallerySlug(statName.toLowerCase().replaceAll(' ', '-')),
    statCategory: 'Ability',
    bonusType,
    value,
    amountSource: 'owner',
    scale: 1,
    group: null,
    ...overrides,
  }
}
const FIRE_DAMAGE: EffectDamage = {
  trigger: 'On hit',
  damageType: 'Fire',
  diceNumber: 1,
  diceSides: 6,
  diceBonus: 0,
  amountFrom: 1,
  scale: 1,
}
function weaponStats(overrides: Partial<ItemWeaponStats>): ItemWeaponStats {
  return {
    critical: null,
    baseDiceCount: null,
    baseDiceSides: null,
    baseDiceBonus: null,
    damageMultiplier: null,
    criticalThreatRange: null,
    criticalMultiplier: null,
    weaponType: 'Longsword',
    proficiency: 'Martial Weapon Proficiency',
    handedness: 'One-handed',
    attackAbilities: [],
    damageAbilities: [],
    damageReductionBypasses: [],
    ...overrides,
  }
}
function armorStats(overrides: Partial<ItemArmorStats>): ItemArmorStats {
  return {
    armorType: 'Heavy',
    armorBonus: null,
    maximumDexterityBonus: null,
    arcaneSpellFailurePercent: null,
    armorCheckPenalty: null,
    shieldBonus: null,
    damageReduction: null,
    ...overrides,
  }
}
function questDrop(slugText: string, name: string, overrides: Partial<LootQuest> = {}): LootQuest {
  return {
    slug: gallerySlug(slugText),
    name,
    level: 12,
    epicLevel: null,
    pack: null,
    patron: null,
    rewardLabel: null,
    raidLabel: null,
    isRaid: false,
    isRareLoot: false,
    isFreeToPlay: false,
    chests: [],
    ...overrides,
  }
}
function itemSource(
  kind: ItemSource['kind'],
  lootLabel: string | null,
  slugText: string | null,
  name: string,
  overrides: Partial<ItemSource> = {},
): ItemSource {
  return {
    kind,
    lootLabel,
    slug: slugText === null ? null : gallerySlug(slugText),
    key: `${kind}-${slugText ?? name}`,
    name,
    vendorLocation: null,
    price: [],
    recipes: [],
    noRecipeReason: null,
    chest: null,
    characterLevel: null,
    isRareLoot: false,
    wikiUrl: null,
    ...overrides,
  }
}
function gallerySlot(
  sortOrder: number,
  label: string,
  family: string,
  overrides: Partial<ItemSlot> = {},
): ItemSlot {
  return {
    sortOrder,
    label,
    kind: family === 'standard' ? 'augment_socket' : 'crafting_slot',
    craftingSystem:
      family === 'standard' ? null : { slug: gallerySlug('gallery-forge'), name: 'Gallery Forge' },
    name: null,
    notCraftingReason: null,
    options: [],
    slotTypeSlug: gallerySlug(`slot-${sortOrder}`),
    optionSetSlug: null,
    ...overrides,
  }
}
const GALLERY_NOTES: Record<NoteKind, Note> = {
  game_bug: {
    kind: 'game_bug',
    field: 'value',
    qualifier: 'Charisma / Penalty',
    text: 'The observed penalty differs from its intended amount.',
    intended: -2,
    assumed: null,
    isInGame: true,
    recorded: '2026-10-23',
  },
  unverified: {
    kind: 'unverified',
    field: 'bonus_type',
    qualifier: 'Elemental Resistance / Competence',
    text: 'The line title and description disagree about the bonus type.',
    intended: null,
    assumed: 'Competence',
    isInGame: false,
    recorded: '2026-10-23',
  },
}
const DAMAGE_NOTES: Note[] = [
  {
    ...GALLERY_NOTES.game_bug,
    field: 'damage',
    qualifier: null,
    text: 'The observed damage differs from its intended amount.',
    intended: '2d6 Fire',
  },
  {
    ...GALLERY_NOTES.unverified,
    field: 'damage',
    qualifier: null,
    text: 'The damage type still needs to be checked in game.',
    assumed: 'Fire',
  },
]
const STORMFORGED_SET = {
  slug: gallerySlug('stormforged'),
  name: 'Stormforged',
  icon: null,
}
const SET_BONUS_AUGMENT: AugmentDetail = {
  matched: null,
  notes: [],
  slug: gallerySlug('augment-crafting-set'),
  name: 'Stormforged Set Choice',
  minimumLevel: 20,
  slots: ['crafting: set bonus'],
  recipes: [],
  description: null,
  effectDescription: null,
  grantedSockets: [],
  sets: [STORMFORGED_SET],
  doesSuppressItemSets: false,
  effects: [],
  modifiers: [],
}
const MOONLIT_SET = { slug: gallerySlug('moonlit-guard'), name: 'Moonlit Guard', icon: null }
const STORMFORGED_BONUS_EFFECTS = [
  galleryEffect('storm-resistance', 'Electric Resistance', 'Enhancement', 10, 0, {
    notes: [{ ...GALLERY_NOTES.unverified, qualifier: 'Electric Resistance / Enhancement' }],
  }),
  galleryEffect('storm-lore', 'Lightning Lore', 'Insightful', 20, 0, {
    description: 'Adds to the damage of your lightning spells.',
  }),
  galleryEffect('storm-fury', 'Stormfury', 'Quality', 3, 0, { damage: [FIRE_DAMAGE] }),
]
export const GALLERY_SETS: readonly SetDetail[] = [
  {
    notes: [],
    slug: STORMFORGED_SET.slug,
    name: STORMFORGED_SET.name,
    augments: [SET_BONUS_AUGMENT],
    items: [
      {
        slug: gallerySlug('stormforged-helm'),
        name: 'Stormforged Helm',
        slot: 'Head',
        minimumLevel: 24,
      },
      {
        slug: gallerySlug('stormforged-gauntlets'),
        name: 'Stormforged Gauntlets',
        slot: 'Hands',
        minimumLevel: 24,
      },
      {
        slug: gallerySlug('stormforged-boots'),
        name: 'Stormforged Boots',
        slot: 'Feet',
        minimumLevel: 24,
      },
    ],
    tiers: [
      { equippedCount: 2, effects: [STORMFORGED_BONUS_EFFECTS[0], STORMFORGED_BONUS_EFFECTS[1]] },
      { equippedCount: 3, effects: [STORMFORGED_BONUS_EFFECTS[2]] },
    ],
  },
  {
    notes: [],
    slug: MOONLIT_SET.slug,
    name: MOONLIT_SET.name,
    augments: [],
    items: [
      {
        slug: gallerySlug('stormforged-helm'),
        name: 'Stormforged Helm',
        slot: 'Head',
        minimumLevel: 24,
      },
      { slug: gallerySlug('moonlit-cloak'), name: 'Moonlit Cloak', slot: 'Back', minimumLevel: 24 },
      { slug: gallerySlug('moonlit-ring'), name: 'Moonlit Ring', slot: 'Ring', minimumLevel: 24 },
      {
        slug: gallerySlug('unverified-note'),
        name: 'Unverified Ward',
        slot: 'Trinket',
        minimumLevel: 20,
      },
    ],
    tiers: [
      {
        equippedCount: 2,
        effects: [galleryEffect('moon-ward', 'Moon Ward', 'Profane', 15, 0)],
      },
    ],
  },
  toSetDetail(escalation as unknown as ApiSetDetail),
  toSetDetail(ethereal as unknown as ApiSetDetail),
]
const ENCHANTED_RING_EFFECTS: Effect[] = [
  galleryEffect('plain', 'Constitution', 'Enhancement', 6, 0),
  galleryEffect('tiered', 'Sheltering', 'Quality', 30, 1, {
    tier: { group: 'Sheltering', rank: 2 },
  }),
  galleryEffect('damage', 'Flame Strike', null, null, 2, { damage: [FIRE_DAMAGE] }),
  galleryEffect('two-values', 'Spell Penetration', 'Competence', 3, 3, { value2: 5 }),
  galleryEffect('calculated', 'Fortification', 'Enhancement', 12, 4, {
    bonuses: [
      effectBonus('Fortification', 'Enhancement', 12, { amountSource: 'default', scale: 2 }),
    ],
  }),
  galleryEffect('grouped', 'Spell Power', 'Equipment', 15, 5, {
    bonuses: [
      effectBonus('Sonic Spell Power', 'Equipment', 15),
      effectBonus('Universal Spell Power', 'Equipment', 15, { statSlug: null }),
      effectBonus('Fire Spell Power', 'Equipment', 15, {
        group: { slug: gallerySlug('spell-power'), name: 'Spell Power' },
      }),
      effectBonus('Cold Spell Power', 'Equipment', 15, {
        group: { slug: gallerySlug('spell-power'), name: 'Spell Power' },
      }),
    ],
  }),
  galleryEffect('untyped', 'Ghostly Touch', null, null, 6),
  galleryEffect('described', 'Deathblock', 'Insightful', null, 7, {
    verboseName: 'Deathblock (instant death immunity)',
    description: 'Immune to effects that kill outright.',
  }),
]
function gallerySocketOption(name: string, overrides: Partial<SlotOption> = {}): SlotOption {
  return {
    matched: null,
    name,
    description: null,
    minimumLevel: 20,
    effects: [],
    grantedSockets: [],
    sets: [],
    recipes: [],
    noRecipeReason: null,
    ...overrides,
  }
}
export const GALLERY_FAILED_SET_OPTION = gallerySocketOption('Moonstone Upgrade', {
  sets: [{ slug: gallerySlug('moonstone'), name: 'Moonstone' }],
})
const AUGMENT_SLOTS_EVERY_FAMILY: ItemSlot[] = [
  gallerySlot(0, 'blue', 'standard'),
  gallerySlot(1, 'red', 'standard'),
  gallerySlot(2, 'yellow', 'standard'),
  gallerySlot(3, 'green', 'standard'),
  gallerySlot(4, 'purple', 'standard'),
  gallerySlot(5, 'orange', 'standard'),
  gallerySlot(6, 'colorless', 'standard'),
  gallerySlot(7, 'sun', 'standard'),
  gallerySlot(8, 'moon', 'standard'),
  gallerySlot(9, 'isle of dread: set bonus', 'dino'),
  gallerySlot(10, 'lamordia: melancholic (accessory)', 'lamordia', {}),
  gallerySlot(11, 'crafting: upgradeable - primary augment', 'crafting', {
    optionSetSlug: gallerySlug('primary-augment-options'),
    options: [
      gallerySocketOption('Add a Blue augment slot', {
        description: 'Add a Blue augment slot to this item',
        minimumLevel: 27,
        grantedSockets: [gallerySlot(0, 'blue', 'standard')],
      }),
    ],
  }),
]
const COLORLESS_AUGMENT: AugmentDetail = {
  matched: null,
  notes: [],
  slug: gallerySlug('augment-colorless-skill'),
  name: 'Clear Skill Gem',
  minimumLevel: 8,
  slots: ['colorless'],
  recipes: [],
  description: null,
  effectDescription: null,
  grantedSockets: [],
  sets: [],
  doesSuppressItemSets: false,
  effects: [galleryEffect('augment-colorless-spot', 'Spot', 'Enhancement', 10, 0)],
  modifiers: [],
}
const setAugmentSlugs = new Set<string>(
  GALLERY_SETS.flatMap((set) => set.augments.map(({ slug }) => slug)),
)
const greenSteelAugments = [...tierOne.augments, ...tierTwo.augments, ...tierThree.augments]
  .filter((augment) => setAugmentSlugs.has(augment.slug))
  .map((augment): AugmentDetail => ({
    ...toAugmentSummary(augment as unknown as ApiAugment),
    notes: [],
    modifiers: [],
    effectDescription: augment.effect_description,
  }))
export const GREEN_STEEL_AUGMENT = greenSteelAugments.find(
  (augment) => augment.slug === '22-charisma-skills-6-umd-151-spell-points',
)!
export const GALLERY_AUGMENTS: readonly AugmentDetail[] = [
  {
    matched: null,
    notes: [
      {
        ...GALLERY_NOTES.unverified,
        field: null,
        qualifier: null,
        text: 'This gem still needs in-game verification.',
        assumed: 'Enhancement',
      },
    ],
    slug: gallerySlug('augment-noted-skill'),
    name: 'Unverified Skill Gem',
    minimumLevel: 8,
    slots: [
      'blue',
      'yellow',
      'green',
      'purple',
      'orange',
      'sun',
      'moon',
      'isle of dread: fang (weapon)',
    ],
    recipes: [],
    description: null,
    effectDescription: null,
    grantedSockets: [],
    sets: [],
    doesSuppressItemSets: false,
    effects: [
      galleryEffect('augment-noted-spot', 'Spot', 'Enhancement', 10, 0, {
        notes: [
          {
            ...GALLERY_NOTES.game_bug,
            qualifier: 'Spot / Enhancement',
            text: 'The observed skill bonus differs from its intended amount.',
            intended: 12,
          },
        ],
      }),
    ],
    modifiers: [],
  },
  {
    matched: null,
    notes: [],
    slug: gallerySlug('augment-blue-skill'),
    name: 'Blue Skill Gem',
    minimumLevel: 8,
    slots: ['blue'],
    recipes: [],
    description: 'A cut gem that sharpens a skill.',
    effectDescription: null,
    grantedSockets: [],
    sets: [],
    doesSuppressItemSets: false,
    effects: [galleryEffect('augment-skill', 'Spot', 'Enhancement', 10, 0)],
    modifiers: [],
  },
  {
    matched: null,
    notes: [],
    slug: gallerySlug('augment-blue-ward'),
    name: 'Blue Warding Gem',
    minimumLevel: null,
    slots: ['blue', 'colorless'],
    recipes: [
      {
        name: 'Blue Warding Gem',
        systemName: 'Cannith',
        recipeGroup: null,
        consumedOutputs: null,
        outputs: [],
        costLines: [
          createCostLine('ingredient', gallerySlug('cannith-essence'), 'Cannith Essence', 3),
        ],
        tier: 'heroic',
      },
    ],
    description: null,
    effectDescription: 'Ward the wearer against energy.',
    grantedSockets: [],
    sets: [],
    doesSuppressItemSets: false,
    effects: [],
    modifiers: [],
  },
  {
    matched: null,
    notes: [],
    slug: gallerySlug('augment-red-power'),
    name: 'Red Power Gem',
    minimumLevel: 12,
    slots: ['red'],
    recipes: [],
    description: null,
    effectDescription: null,
    grantedSockets: [],
    sets: [],
    doesSuppressItemSets: false,
    effects: [galleryEffect('augment-power', 'Melee Power', 'Enhancement', 8, 0)],
    modifiers: [],
  },
  GREEN_STEEL_AUGMENT,
  COLORLESS_AUGMENT,
  SET_BONUS_AUGMENT,
  toAugmentDetail(clawCapture as unknown as ApiAugmentDetail),
]
const skillAugments = ['Balance', 'Bluff', 'Concentration', 'Diplomacy', 'Disable Device'].map(
  (skill, index): AugmentDetail => ({
    ...GALLERY_AUGMENTS[1],
    slug: gallerySlug('gallery-skill-' + index),
    name: `Gallery ${skill} +10`,
    description: null,
    effects: [galleryEffect('gallery-skill-' + index, skill, 'Enhancement', 10, 0)],
  }),
)
export const GALLERY_AUGMENT_DETAILS = [
  ...new Map(
    [...GALLERY_AUGMENTS, ...greenSteelAugments, ...skillAugments].map((augment) => [
      augment.slug,
      augment,
    ]),
  ).values(),
]
const GALLERY_LONG_COST_ITEM = galleryItem(
  'long-cost-item',
  'Gallery Weapon with a Long Linked Name for Testing Wrapped Price and Recipe Lines',
)
const GALLERY_MIXED_COSTS = [
  createCostLine('vendor_currency', gallerySlug('tokens'), 'Gallery Tokens', 1),
  createCostLine(
    'ingredient',
    gallerySlug('concentrated-dust'),
    'Concentrated Gallery Dust with a Long Plain Name for Testing Wrapped Cost Lines',
    10,
  ),
  createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 400),
  createCostLine('item', GALLERY_LONG_COST_ITEM.slug, GALLERY_LONG_COST_ITEM.name, 2500),
]
const GALLERY_ATTUNED_ARMOR: ItemRuleDefinition = {
  slug: gallerySlug('attuned-armor'),
  name: 'Attuned Armor',
  requirement: 'Attuned',
  alternatives: [{ conditions: [{ fact: 'category', values: ['Armor'] }] }],
  itemCount: 20,
}
const GALLERY_LONG_ITEM_LIST = {
  slug: gallerySlug('accepted-weapons-and-armor'),
  name: 'Gallery Weapons and Armor Accepted for Shining Reliquary Trades',
}
const GALLERY_RECIPE_BASE: Recipe = {
  name: '',
  tier: 'any',
  recipeGroup: null,
  systemName: null,
  outputs: [],
  costLines: [],
  consumedOutputs: null,
}
function galleryForgeRecipe(
  name: string,
  costLines: CostLine[],
  systemName = 'Gallery Forge',
): Recipe {
  return { ...GALLERY_RECIPE_BASE, name, systemName, costLines }
}
const CHIME_ITEM = toItem(chimeCapture as unknown as ApiItemDetail)
const FILLED_SOCKET_ITEM = galleryItem('filled-sockets', 'Gallery Filled Sockets', {
  effects: [galleryEffect('socket-carrier-constitution', 'Constitution', 'Enhancement', 6, 0)],
  ...itemSlotCollections([
    gallerySlot(0, 'blue', 'standard'),
    gallerySlot(1, 'crafting: set bonus', 'crafting'),
    gallerySlot(2, 'crafting: ability', 'crafting', {
      optionSetSlug: gallerySlug('ability-options'),
      options: [
        gallerySocketOption('Strength Choice', {
          recipes: [
            ['dust', 'thread', 'powder'],
            ['token', 'thread'],
          ].map((ingredients) => ({
            ...galleryForgeRecipe(
              'Strength Choice',
              ingredients.map((ingredient) =>
                ingredient === 'powder'
                  ? GALLERY_MIXED_COSTS[1]
                  : createCostLine(
                      'ingredient',
                      gallerySlug(ingredient),
                      `Gallery ${ingredient}`,
                      10,
                    ),
              ),
            ),
            recipeGroup: 'Ability',
          })),
          effects: [galleryEffect('socket-strength', 'Strength', 'Enhancement', 8, 0)],
        }),
      ],
    }),
    gallerySlot(3, 'crafting: defense', 'crafting', {
      optionSetSlug: gallerySlug('defense-options'),
      options: [
        gallerySocketOption('Defense Choice', {
          effects: [
            galleryEffect('socket-armor', 'Armor Class', 'Insightful', 4, 0),
            galleryEffect('socket-resistance', 'Resistance', 'Resistance', 8, 1),
          ],
        }),
      ],
    }),
    gallerySlot(4, 'crafting: socket upgrade', 'crafting', {
      optionSetSlug: gallerySlug('socket-upgrade-options'),
      options: [
        gallerySocketOption('Add a Purple socket', {
          grantedSockets: [gallerySlot(0, 'purple', 'standard')],
        }),
      ],
    }),
    gallerySlot(5, 'crafting: unavailable choices', 'crafting', {
      optionSetSlug: gallerySlug('empty-options'),
    }),
    gallerySlot(6, 'colorless', 'standard'),
    { ...CHIME_ITEM.craftingSlots[1], sortOrder: 7 },
  ]),
})
export const GALLERY_FILLED_SOCKET_PICKS: SocketPicks = new Map<string, SocketPick>([
  ['socket-0', { kind: 'augment', augment: GALLERY_AUGMENTS[1], recipePosition: 0 }],
  ['socket-1', { kind: 'augment', augment: SET_BONUS_AUGMENT, recipePosition: 0 }],
  ['socket-6', { kind: 'augment', augment: GALLERY_AUGMENTS[2], recipePosition: 0 }],
  ...itemSlots(FILLED_SOCKET_ITEM)
    .filter((socket) => socket.options.length)
    .map(
      (socket) =>
        [
          `socket-${socket.sortOrder}`,
          { kind: 'option' as const, position: 0, option: socket.options[0], recipePosition: 0 },
        ] as const,
    ),
])
const TWO_RECIPE_CHOICES = [
  {
    name: 'Forged Blade',
    effects: [galleryEffect('socket-forged-strength', 'Strength', 'Enhancement', 9, 0)],
    places: ['Gallery Forge', 'Gallery Forge'],
    sharedCost: { Iron: 90, Oak: 80 },
    costByRecipe: [{ Leather: 70 }, { [GALLERY_MIXED_COSTS[1].name]: 42 }],
  },
  {
    name: 'Silvered Edge',
    effects: [],
    places: ['Gallery Forge', 'Gallery Altar'],
    sharedCost: { Silver: 50, Silk: 44 },
    costByRecipe: [{ Amber: 30 }, { Pearl: 95 }],
  },
  {
    name: 'Tempered Core',
    effects: [],
    places: ['Gallery Forge', 'Gallery Forge'],
    sharedCost: { Salt: 20, Ash: 10 },
    costByRecipe: [{ Coal: 5 }, { Coal: 4 }],
  },
].map(({ name, effects, places, sharedCost, costByRecipe }) =>
  gallerySocketOption(name, {
    effects,
    recipes: costByRecipe.map((ownCost, position) =>
      galleryForgeRecipe(
        name,
        Object.entries({ ...sharedCost, ...ownCost }).map(([ingredient, quantity]) =>
          createCostLine(
            'ingredient',
            gallerySlug(ingredient.toLowerCase().replaceAll(' ', '-')),
            ingredient,
            quantity,
          ),
        ),
        places[position],
      ),
    ),
  }),
)
const KEEPER_INGREDIENTS = [
  createCostLine('item', gallerySlug('greataxe'), 'Gallery Greataxe', 4),
  createCostLine('item', gallerySlug('cloak'), 'Gallery Cloak', 3),
  createCostLine('ingredient', gallerySlug('keeper-ingot'), 'Gallery Ingot', 2),
  createCostLine('ingredient', gallerySlug('keeper-varnish'), 'Gallery Varnish', 5),
]
const KEEPER_CHOICES = [
  { name: 'Keeper’s Edge', costLines: GALLERY_MIXED_COSTS },
  { name: 'Keeper’s Guard', costLines: KEEPER_INGREDIENTS },
].map(({ name, costLines }) =>
  gallerySocketOption(name, { recipes: [galleryForgeRecipe(name, costLines)] }),
)
export const GALLERY_KEEPER_PICKS: SocketPicks = new Map(
  KEEPER_CHOICES.map((option, index) => [
    `socket-${index}`,
    { kind: 'option' as const, position: 0, option, recipePosition: 0 },
  ]),
)
export const GALLERY_SEVERAL_RECIPES_ITEM = galleryItem(
  'several-recipes',
  'Gallery Blade With Several Recipes',
  itemSlotCollections(
    TWO_RECIPE_CHOICES.map((option, index) =>
      gallerySlot(index, `crafting: tier ${index + 1}`, 'crafting', {
        optionSetSlug: gallerySlug(`several-recipes-tier-${index + 1}`),
        options: [option],
      }),
    ),
  ),
)
export const GALLERY_SEVERAL_RECIPES_PICKS: SocketPicks = new Map(
  TWO_RECIPE_CHOICES.map((option, index) => [
    `socket-${index}`,
    { kind: 'option', position: 0, option, recipePosition: 0 },
  ]),
)
const CHOICE_SHAPES = [
  {
    shape: 'one line',
    option: gallerySocketOption('Martial Constitution, Acid Blast', {
      effects: [galleryEffect('shape-constitution', 'Constitution', 'Alchemical', 2, 0)],
    }),
  },
  {
    shape: 'several lines',
    option: gallerySocketOption('Martial Dexterity, Doublestrike', {
      effects: [
        galleryEffect('shape-dexterity', 'Dexterity', 'Alchemical', 2, 0),
        galleryEffect('shape-doublestrike', 'Doublestrike', 'Enhancement', 6, 1),
      ],
    }),
  },
  {
    shape: 'a line with no type or value',
    option: gallerySocketOption('Miserable Undead Bane', {
      effects: [galleryEffect('shape-undead-bane', 'Undead Bane 7', null, null, 0)],
    }),
  },
  {
    shape: 'a set bonus only',
    option: gallerySocketOption('Stormforged Upgrade', { sets: [STORMFORGED_SET] }),
  },
  { shape: 'no lines', option: gallerySocketOption('Plain Upgrade') },
  { shape: 'an augment with three effects and two sets', augment: GREEN_STEEL_AUGMENT },
  {
    shape: 'a long choice name',
    option: gallerySocketOption(
      '+11 Orb Bonus, Insightful Spell Lore II, Intelligence +11, Charisma +11 and an Orange Augment slot',
      {
        effects: [
          galleryEffect('shape-intelligence', 'Intelligence', 'Enhancement', 11, 0),
          galleryEffect('shape-charisma', 'Charisma', 'Enhancement', 11, 1),
        ],
      },
    ),
  },
]
const shapeOptions = CHOICE_SHAPES.flatMap(({ option }) => (option ? [option] : []))
export const GALLERY_CHOICE_SHAPES_ITEM = galleryItem(
  'choice-shapes',
  'Gallery Trinket With Every Choice Shape',
  itemSlotCollections(
    CHOICE_SHAPES.map(({ augment }, index) =>
      augment
        ? gallerySlot(index, augment.slots[0], 'crafting')
        : gallerySlot(index, `crafting: shape ${index + 1}`, 'crafting', {
            optionSetSlug: gallerySlug(`choice-shapes-${index + 1}`),
            options: shapeOptions,
          }),
    ),
  ),
)
export const GALLERY_CHOICE_SHAPES = CHOICE_SHAPES.map(({ shape, option, augment }, position) => ({
  shape,
  socketKey: `socket-${position}`,
  pick: (augment
    ? { kind: 'augment', augment, recipePosition: 0 }
    : {
        kind: 'option',
        position: shapeOptions.indexOf(option),
        option,
        recipePosition: 0,
      }) satisfies SocketPick,
}))
export const GALLERY_CHOICE_SHAPES_PICKS: SocketPicks = new Map(
  GALLERY_CHOICE_SHAPES.map(({ socketKey, pick }) => [socketKey, pick]),
)
export const GALLERY_SOCKET_MATCHES: Record<'bonus' | 'set' | 'color', ItemMatch> = {
  bonus: {
    effects: [0],
    sets: [],
    setTiers: [],
    effectNames: [],
    reasons: [
      {
        source: {
          kind: 'choice',
          slot: 'crafting_slot',
          sortOrder: 2,
          choice: {
            kind: 'option',
            name: itemSlots(FILLED_SOCKET_ITEM)[2].options[0].name,
            optionSetSlug: itemSlots(FILLED_SOCKET_ITEM)[2].optionSetSlug!,
            position: 0,
          },
        },
        text: `can take ${itemSlots(FILLED_SOCKET_ITEM)[2].options[0].name}`,
        words: [],
        matchingNames: [],
        filters: [{ filter: 'bonus', value: 'Strength' }],
      },
    ],
    search: null,
    augmentSockets: [],
    randomEffects: [],
    craftingSlots: [
      {
        sortOrder: 2,
        count: 1,
        first: {
          matchingNames: [],
          kind: 'option',
          name: itemSlots(FILLED_SOCKET_ITEM)[2].options[0].name,
          optionSetSlug: itemSlots(FILLED_SOCKET_ITEM)[2].optionSetSlug!,
          position: 0,
          matched: { effects: [0], sets: [], setTiers: [] },
        },
      },
    ],
  },
  set: {
    effects: [],
    sets: [],
    setTiers: [],
    effectNames: [],
    reasons: [],
    search: null,
    augmentSockets: [],
    randomEffects: [],
    craftingSlots: [
      {
        sortOrder: 1,
        count: 1,
        first: {
          matchingNames: [],
          kind: 'augment',
          slug: SET_BONUS_AUGMENT.slug,
          name: SET_BONUS_AUGMENT.name,
          matched: {
            effects: [],
            sets: SET_BONUS_AUGMENT.sets,
            setTiers: [],
          },
        },
      },
    ],
  },
  color: {
    effects: [],
    sets: [],
    setTiers: [],
    craftingSlots: [],
    randomEffects: [],
    effectNames: [],
    reasons: [
      {
        source: {
          kind: 'choice',
          slot: 'augment_socket',
          sortOrder: 0,
          choice: {
            kind: 'augment',
            name: GALLERY_AUGMENTS[1].name,
            slug: GALLERY_AUGMENTS[1].slug,
          },
        },
        text: `can take ${GALLERY_AUGMENTS[1].name}`,
        words: [],
        matchingNames: ['Spot'],
        filters: [{ filter: 'bonus', value: 'Spot' }],
      },
    ],
    search: null,
    augmentSockets: [
      {
        sortOrder: 0,
        count: 1,
        first: {
          matchingNames: ['Spot'],
          kind: 'augment',
          slug: GALLERY_AUGMENTS[1].slug,
          name: GALLERY_AUGMENTS[1].name,
          matched: { effects: [0], sets: [], setTiers: [] },
        },
      },
    ],
  },
}
const CHIME_SLOT = CHIME_ITEM.craftingSlots[0]
const DINOSAUR_SLOT = toItem(dinosaurCapture as unknown as ApiItemDetail).craftingSlots.find(
  (slot) => slot.slotTypeSlug === clawCapture.slots[0].slug,
)!
const CLOAK_SLOT = toItem(cloakCapture as unknown as ApiItemDetail).randomEffects[0]
const LEGACY_SLOT = toItem(legacyCapture as unknown as ApiItemDetail).craftingSlots[0]
const TITAN_SLOT = toItem(titanCapture as unknown as ApiItemDetail).craftingSlots[0]
const CHIME_PICK: SocketPick = {
  kind: 'option',
  option: CHIME_SLOT.options[0],
  position: 0,
  recipePosition: 0,
}
const MATCHED_CHIME_CHOICES: SocketChoice[] = chimeMatchCapture.options.map((option) => ({
  kind: 'option',
  position: option.position,
  option: toSlotOption(option as unknown as ApiOptionRow, '/gallery/options', ''),
}))
export const GALLERY_SLOT_EXAMPLES = (
  [
    {
      title: 'Colour socket',
      slug: 'colour-socket',
      name: 'Gallery Colour Socket',
      branch: 'A blue colour socket with a searchable augment picker',
      slot: gallerySlot(0, 'blue', 'standard'),
    },
    {
      title: 'Filled colorless socket',
      slug: 'filled-colorless-socket',
      name: 'Gallery Colorless Socket',
      branch:
        'Colorless Augment Slot, the longest name an ordinary slot has, under a pick with no cost',
      slot: gallerySlot(0, 'colorless', 'standard'),
      pick: { kind: 'augment', augment: COLORLESS_AUGMENT, recipePosition: 0 },
    },
    {
      title: 'Dinosaur Bone mirror slot',
      slug: 'dinosaur-mirror',
      name: dinosaurCapture.name,
      branch:
        'An accessory mirror reads the Dinosaur Bone augment list, including its spell penetration augment',
      slot: DINOSAUR_SLOT,
      pick: { kind: 'augment', augment: GALLERY_AUGMENTS.at(-1)!, recipePosition: 0 },
    },
    {
      title: 'Vaults fixed option',
      slug: 'vaults-option',
      name: chimeCapture.name,
      branch: 'The Vaults of the Artificers Tier 2 slot opens its fixed option list',
      slot: CHIME_SLOT,
    },
    {
      title: 'Several-line choice',
      slug: 'several-line-choice',
      name: chimeCapture.name,
      branch: 'One chosen upgrade supplies separate Sonic Lore and Resonance effect rows',
      slot: CHIME_SLOT,
      pick: CHIME_PICK,
    },
    {
      title: 'Choice granting a socket',
      slug: 'granted-colour-socket',
      name: chimeCapture.name,
      branch: 'The selected upgrade adds a colourless socket with its own colour augment picker',
      slot: CHIME_SLOT,
      pick: CHIME_PICK,
    },
    {
      title: 'Legacy crafting row',
      slug: 'legacy-crafting-row',
      name: legacyCapture.name,
      branch:
        'A legacy upgrade has no crafting system and displays its served reason without a picker',
      slot: LEGACY_SLOT,
    },
    {
      title: 'Prismatic Cloak random effect',
      slug: 'prismatic-random-effect',
      name: cloakCapture.name,
      branch: 'Random effects use their option-set list and never add a crafting cost',
      slot: CLOAK_SLOT,
      pick: { kind: 'option', option: CLOAK_SLOT.options[0], position: 0, recipePosition: 0 },
    },
    {
      title: 'Random effect without choices',
      slug: 'random-effect-without-choices',
      name: 'Gallery Random Effect Without Choices',
      branch: 'A random effect without an option set remains read-only',
      slot: { ...CLOAK_SLOT, optionSetSlug: null, options: [] },
    },
    {
      title: 'Crafting pick with a cost',
      slug: 'costed-crafting-pick',
      name: chimeCapture.name,
      branch: 'The chosen Vaults upgrade shows its three ingredients in folded Cost to craft',
      slot: CHIME_SLOT,
      pick: CHIME_PICK,
    },
    {
      title: 'Crafting pick with a stated reason',
      slug: 'stated-reason-crafting-pick',
      name: titanCapture.name,
      branch:
        'A Nearly Finished choice with no known recipe says so where other choices say No cost listed',
      slot: TITAN_SLOT,
      pick: { kind: 'option', option: TITAN_SLOT.options[0], position: 0, recipePosition: 0 },
    },
    {
      title: 'Picked matching choice',
      slug: 'matched-crafting-pick',
      name: chimeCapture.name,
      branch: 'Sonic Spell Lore is marked on the picked line and the picker choice',
      slot: CHIME_SLOT,
      pick: CHIME_PICK,
      matchParameters: {
        bonus: [
          MATCHED_CHIME_CHOICES[0].kind === 'option'
            ? MATCHED_CHIME_CHOICES[0].option.effects[0].bonuses[0].statName
            : '',
        ],
        include_crafting: true,
      },
      matchingChoices: MATCHED_CHIME_CHOICES,
    },
  ] satisfies {
    title: string
    slug: string
    name: string
    branch: string
    slot: ItemSlot
    pick?: SocketPick
    matchParameters?: ApiQueryParameters
    matchingChoices?: SocketChoice[]
  }[]
).map((example) => ({
  ...example,
  item: galleryItem(example.slug, example.name, itemSlotCollections([example.slot])),
  socketPicks: new Map<string, SocketPick>(
    example.pick ? [[`socket-${example.slot.sortOrder}`, example.pick]] : [],
  ),
}))
const LONGEST_CHEST_TEXT =
  'staff quarters chests, or turn in 25 legendary bleak alternators, conductors, insulators, resistors and mementos at wicked viktranium experiment crafting in ludendorf wax museum or the opening room of'
const GALLERY_CHEST_TEXT_ITEMS: readonly Item[] = [
  {
    slugText: 'long-name-longest-chest',
    name: 'Legendary Cataclysmic Repeating Heavy Crossbow',
    chest: LONGEST_CHEST_TEXT,
    isRareLoot: true,
  },
  {
    slugText: 'short-name-longest-chest',
    name: 'Gallery Bow',
    chest: LONGEST_CHEST_TEXT,
    isRareLoot: false,
  },
  {
    slugText: 'long-name-short-chest',
    name: 'Legendary Ferrocrystal Repeating Heavy Crossbow',
    chest: 'any chest',
    isRareLoot: true,
  },
  {
    slugText: 'short-name-short-chest',
    name: 'Gallery Sling',
    chest: 'any chest',
    isRareLoot: false,
  },
  { slugText: 'no-chest', name: 'Gallery Dart', chest: null, isRareLoot: false },
].map(({ slugText, name, chest, isRareLoot }) =>
  galleryItem(slugText, name, {
    equipmentSlot: 'Main Hand',
    minimumLevel: 34,
    adventurePackDrops: [
      itemSource(
        'adventurePack',
        'Anywhere in the pack',
        'gallery-chest-pack',
        'Gallery Chest Pack',
        {
          chest,
          isRareLoot,
        },
      ),
    ],
  }),
)
const festival = itemSource('event', 'Event reward', 'gallery-festival', 'Gallery Festival')

export const GALLERY_ITEMS: readonly Item[] = [
  ...GALLERY_SLOT_EXAMPLES.map((example) => example.item),
  FILLED_SOCKET_ITEM,
  GALLERY_SEVERAL_RECIPES_ITEM,
  GALLERY_CHOICE_SHAPES_ITEM,
  GALLERY_LONG_COST_ITEM,
  galleryItem('noted-augment', 'Noted Gem Carrier', {
    ...itemSlotCollections([gallerySlot(0, 'blue', 'standard')]),
  }),
  galleryItem('game-bug-note', 'Observed Penalty', {
    notes: [{ ...GALLERY_NOTES.game_bug, field: 'remove', qualifier: 'Intelligence / Penalty' }],
    effects: [
      galleryEffect('noted-penalty', 'Charisma', 'Penalty', -4, 0, {
        notes: [GALLERY_NOTES.game_bug],
      }),
      galleryEffect('unnoted-strength', 'Strength', 'Enhancement', 6, 1),
    ],
  }),
  galleryItem('unverified-note', 'Unverified Ward', {
    sets: [MOONLIT_SET],
    notes: [
      {
        ...GALLERY_NOTES.unverified,
        field: null,
        qualifier: null,
        text: 'The current item still needs to be checked.',
        assumed: 'Legacy enchantments',
      },
    ],
    effects: [
      galleryEffect('noted-resistance', 'Elemental Resistance', 'Competence', 10, 0, {
        notes: [GALLERY_NOTES.unverified],
      }),
      galleryEffect('unnoted-fortitude', 'Fortitude Save', 'Resistance', 6, 1),
    ],
  }),
  galleryItem('noted-damage', 'Noted Flame', {
    isMinorArtifact: true,
    effects: [
      galleryEffect('noted-flame-strike', 'Flame Strike', null, null, 0, {
        notes: [DAMAGE_NOTES[0]],
        damage: [FIRE_DAMAGE],
      }),
      galleryEffect('noted-burning-strike', 'Burning Strike', null, null, 1, {
        notes: DAMAGE_NOTES,
        damage: [FIRE_DAMAGE],
      }),
    ],
  }),
  galleryItem('legacy-craftable-ring', 'Legacy Craftable Ring', {
    equipmentSlot: 'Ring',
    category: 'Ring',
    minimumLevel: 28,
    isLegacy: true,
    description:
      'A ring from an older age of the world, forged for adventurers who delved into the deepest vaults. Its band hums faintly whenever a spellcaster stands nearby, and the stone at its centre shifts colour with the mood of its wearer. Few of these remain, and fewer still keep their full power.',
    ...itemSlotCollections([gallerySlot(0, 'blue', 'standard'), gallerySlot(1, 'red', 'standard')]),
    effects: [galleryEffect('plain', 'Constitution', 'Enhancement', 6, 0)],
    quests: [
      questDrop('vault-of-shadows', 'The Vault of Shadows', {
        pack: 'Gallery Pack',
        level: 28,
        epicLevel: 32,
        raidLabel: 'Raid',
        isRaid: true,
        isRareLoot: true,
        chests: ['raid end chest'],
      }),
    ],
    sourcesBeyondQuests: [
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        wikiUrl: 'https://ddowiki.com/page/Gallery_Forge',
      }),
    ],
  }),
  galleryItem('plain-trinket', 'Plain Trinket', { minimumLevel: null, wikiUrl: null }),
  galleryItem('longsword', 'Gallery Longsword', {
    equipmentSlot: 'Main Hand',
    category: 'Weapon',
    type: 'Longsword',
    minimumLevel: 26,
    enhancementBonus: 5,
    material: 'Adamantine',
    description: 'A balanced blade with a numeric threat range and multiplier.',
    weaponStats: weaponStats({
      critical: '19-20/x2',
      baseDiceCount: 1,
      baseDiceSides: 8,
      baseDiceBonus: 0,
      damageMultiplier: 1,
      criticalThreatRange: 2,
      criticalMultiplier: 2,
      attackAbilities: ['Strength', 'Dexterity'],
      damageAbilities: ['Strength'],
      damageReductionBypasses: ['Adamantine', 'Magic', 'Silver'],
    }),
  }),
  galleryItem('greataxe', 'Gallery Greataxe', {
    equipmentSlot: 'Main Hand',
    category: 'Weapon',
    type: 'Greataxe',
    minimumLevel: 26,
    weaponStats: weaponStats({
      critical: '19-20/x3',
      baseDiceCount: 1,
      baseDiceSides: 12,
      baseDiceBonus: 4,
      damageMultiplier: 1.5,
      weaponType: 'Greataxe',
      handedness: 'Two-handed',
      attackAbilities: ['Dexterity'],
    }),
  }),
  galleryItem('odd-weapon', 'Gallery Oddity', {
    equipmentSlot: 'Main Hand',
    category: 'Weapon',
    weaponStats: weaponStats({
      critical: 'Special',
      weaponType: 'Unknown',
      proficiency: null,
      handedness: null,
    }),
  }),
  galleryItem('tower-shield', 'Gallery Tower Shield', {
    equipmentSlot: 'Off Hand',
    category: 'Shield',
    type: 'Tower Shield',
    minimumLevel: 26,
    enhancementBonus: 4,
    material: 'Mithral',
    armorStats: armorStats({
      armorType: 'Tower',
      shieldBonus: 8,
      maximumDexterityBonus: 2,
      arcaneSpellFailurePercent: 40,
      armorCheckPenalty: -10,
    }),
  }),
  galleryItem('plate', 'Gallery Plate', {
    equipmentSlot: 'Body',
    category: 'Armor',
    type: 'Full Plate',
    minimumLevel: 26,
    enhancementBonus: 6,
    material: 'Adamantine',
    requiredRace: 'Warforged',
    armorStats: armorStats({
      armorBonus: 16,
      maximumDexterityBonus: 1,
      arcaneSpellFailurePercent: 35,
      armorCheckPenalty: -6,
      damageReduction: 5,
    }),
  }),
  galleryItem('cloak', 'Gallery Cloak', {
    equipmentSlot: 'Back',
    category: 'Cloak',
    material: 'Silk',
    requiredRace: 'Elf',
  }),
  galleryItem('enchanted-ring', 'Gallery Enchanted Ring', {
    equipmentSlot: 'Ring',
    category: 'Ring',
    minimumLevel: 30,
    enhancementBonus: 3,
    effects: ENCHANTED_RING_EFFECTS,
  }),
  galleryItem('largest-folds', 'Gallery Keeper’s Blade', {
    equipmentSlot: 'Main Hand',
    category: 'Weapon',
    type: 'Longsword',
    minimumLevel: 34,
    enhancementBonus: 15,
    material: 'Adamantine',
    description: [
      'Forged in the first year of the gallery, this blade was carried by every one of its keepers and mended by most of them. ',
      'The hilt is wrapped in wire from the Hollow Vault, and the runes along the fuller were cut by three different hands, which is why no two of them agree. ',
      'Keep it dry, keep it oiled, and never leave it beside the ledger overnight. ',
      'Do not point it at a visitor, a curator or anything that hums. ',
      'Do not strike stone with it, and do not try to pry the gem from its pommel, however loose the gem may seem.\n\n',
      'WARNING: The gallery takes no blame for burns, lost eyebrows or sudden weather. ',
      'Return the blade to its case by sunset.',
    ].join(''),
    weaponStats: weaponStats({
      critical: '19-20/x2',
      criticalThreatRange: 2,
      criticalMultiplier: 2,
      damageReductionBypasses: ['Adamantine', 'Magic'],
    }),
    effects: [
      galleryEffect('noted-penalty', 'Charisma', 'Penalty', -4, 0, {
        notes: [GALLERY_NOTES.game_bug],
      }),
      ENCHANTED_RING_EFFECTS[4],
      ENCHANTED_RING_EFFECTS[2],
      ENCHANTED_RING_EFFECTS[3],
      ENCHANTED_RING_EFFECTS[5],
      galleryEffect('largest-0', 'Strength', 'Enhancement', 15, 5),
      galleryEffect('largest-1', 'Accuracy', 'Competence', 23, 6),
      galleryEffect('largest-2', 'Deadly', 'Competence', 12, 7),
      galleryEffect('largest-3', 'Doublestrike', 'Enhancement', 17, 8),
      galleryEffect('largest-4', 'Armor-Piercing', 'Enhancement', 23, 9),
      galleryEffect('largest-5', 'Seeker', 'Enhancement', 15, 10),
      galleryEffect('largest-6', 'Physical Sheltering', 'Enhancement', 38, 11),
    ].map((effect, sortOrder) => ({ ...effect, sortOrder })),
    ...itemSlotCollections(
      KEEPER_CHOICES.map((option, index) =>
        gallerySlot(index, `crafting: keeper ${index + 1}`, 'crafting', {
          optionSetSlug: gallerySlug(`keeper-${index + 1}`),
          options: [option],
        }),
      ),
    ),
    quests: [
      questDrop('vault-of-shadows', 'The Vault of Shadows', { level: 28, epicLevel: 32 }),
      questDrop('keepers-watch', 'The Watch of the Keepers', { isRareLoot: true }),
      questDrop('free-tutorial', 'A Free Tutorial', { level: 2, rewardLabel: 'End reward' }),
    ],
    sourcesBeyondQuests: [
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        wikiUrl: 'https://ddowiki.com/page/Gallery_Forge',
        recipes: [
          {
            ...GALLERY_RECIPE_BASE,
            name: 'Gallery Keeper’s Blade',
            systemName: 'Gallery Forge',
            costLines: [...KEEPER_INGREDIENTS, ...GALLERY_MIXED_COSTS],
          },
        ],
      }),
    ],
  }),
  galleryItem('stormforged-helm', 'Stormforged Helm', {
    equipmentSlot: 'Head',
    category: 'Helm',
    minimumLevel: 24,
    sets: [STORMFORGED_SET, MOONLIT_SET],
    effects: [galleryEffect('plain', 'Constitution', 'Enhancement', 6, 0)],
  }),
  galleryItem('moonstone-gauntlets', 'Moonstone Gauntlets', {
    equipmentSlot: 'Hands',
    category: 'Gloves',
    ...itemSlotCollections([
      gallerySlot(0, 'crafting: upgrade', 'crafting', {
        optionSetSlug: gallerySlug('moonstone-upgrades'),
        options: [GALLERY_FAILED_SET_OPTION],
      }),
    ]),
  }),
  galleryItem('stormforged-gauntlets', 'Stormforged Gauntlets', {
    equipmentSlot: 'Hands',
    category: 'Gloves',
    minimumLevel: 24,
    sets: [STORMFORGED_SET],
  }),
  galleryItem('stormforged-boots', 'Stormforged Boots', {
    equipmentSlot: 'Feet',
    category: 'Boots',
    minimumLevel: 24,
    sets: [STORMFORGED_SET],
  }),
  galleryItem('moonlit-cloak', 'Moonlit Cloak', {
    equipmentSlot: 'Back',
    category: 'Cloak',
    minimumLevel: 24,
    sets: [MOONLIT_SET],
  }),
  galleryItem('moonlit-ring', 'Moonlit Ring', {
    equipmentSlot: 'Ring',
    category: 'Ring',
    minimumLevel: 24,
    sets: [MOONLIT_SET],
  }),
  galleryItem('socketed-bracers', 'Gallery Socketed Bracers', {
    equipmentSlot: 'Wrist',
    category: 'Bracers',
    minimumLevel: 28,
    ...itemSlotCollections(AUGMENT_SLOTS_EVERY_FAMILY),
  }),
  galleryItem('unordered-sockets', 'Gallery Unordered Sockets', {
    ...itemSlotCollections([
      gallerySlot(0, 'lamordia: melancholic (accessory)', 'lamordia'),
      gallerySlot(1, 'sun', 'standard'),
      gallerySlot(2, 'crafting: upgradeable - primary augment', 'crafting'),
      gallerySlot(3, 'blue', 'standard'),
      gallerySlot(4, 'red', 'standard'),
    ]),
  }),
  galleryItem('quest-drops', 'Gallery Quest Drops', {
    quests: [
      questDrop('delvers-hollow', "Delver's Hollow", {
        pack: 'Gallery Pack',
        patron: 'The Free Agents',
      }),
      questDrop('vault-of-shadows', 'The Vault of Shadows', {
        pack: 'Gallery Pack',
        level: 28,
        epicLevel: 32,
        raidLabel: 'Raid',
        isRaid: true,
        isRareLoot: true,
        chests: ['raid end chest'],
      }),
      questDrop('free-tutorial', 'A Free Tutorial', {
        level: 2,
        isFreeToPlay: true,
        rewardLabel: 'End reward',
        chests: ['any end chest', 'bonus chest'],
      }),
    ],
  }),
  galleryItem('chains-and-sagas', 'Gallery Chains And Sagas', {
    questChains: [
      {
        slug: gallerySlug('lost-seekers'),
        name: 'The Lost Seekers',
        lootLabel: 'Chain end reward',
        isRareLoot: true,
        wikiUrl: 'https://ddowiki.com/page/The_Lost_Seekers',
      },
    ],
    sagas: [
      {
        slug: gallerySlug('mist-saga'),
        name: 'The Mists Saga',
        tier: 'legendary',
        lootLabel: 'Saga reward',
        isRareLoot: false,
        wikiUrl: null,
      },
    ],
    adventurePackDrops: [
      itemSource('adventurePack', 'Anywhere in the pack', 'gallery-pack', 'Gallery Pack', {
        chest: 'any end chest',
        isRareLoot: true,
      }),
    ],
  }),
  ...GALLERY_CHEST_TEXT_ITEMS,
  galleryItem('vendor-and-crafted', 'Gallery Vendor And Crafted', {
    sourcesBeyondQuests: [
      itemSource('vendor', 'Vendor', 'gallery-merchant', 'Raam Lukress', {
        vendorLocation: 'Blue Water Inn',
        price: [
          createCostLine(
            'vendor_currency',
            gallerySlug('vistani-talisman'),
            'Vistani Talisman',
            40,
          ),
          createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 2),
          createCostLine(
            'item_list',
            gallerySlug('heroic-shining-reliquary-weapons'),
            'Heroic Shining Reliquary Weapons',
            2,
          ),
          createCostLine('item_rule', GALLERY_ATTUNED_ARMOR.slug, GALLERY_ATTUNED_ARMOR.name, 1),
          createCostLine('item_list', GALLERY_LONG_ITEM_LIST.slug, GALLERY_LONG_ITEM_LIST.name, 2),
        ],
      }),
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        wikiUrl: 'https://ddowiki.com/page/Gallery_Forge',
      }),
      itemSource('challengePack', 'Challenge rewards', null, 'Gallery Challenge', {
        isRareLoot: true,
      }),
      festival,
      itemSource('starter', null, null, 'Starting gear'),
    ],
  }),
  galleryItem('plain-costs', 'Gallery Plain Prices', {
    sourcesBeyondQuests: [
      itemSource('vendor', 'Vendor', 'gallery-merchant', 'Raam Lukress', {
        price: [
          createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 1),
          createCostLine('vendor_currency', gallerySlug('tokens'), 'Gallery Tokens', 10),
        ],
      }),
    ],
  }),
  galleryItem('three-line-price', 'Gallery Folded Price', {
    sourcesBeyondQuests: [
      itemSource('vendor', 'Vendor', 'gallery-merchant', 'Raam Lukress', {
        price: GALLERY_MIXED_COSTS.slice(0, 3),
      }),
    ],
  }),
  galleryItem('mixed-costs', 'Gallery Weapon With Mixed Prices and a Long Item Name', {
    sourcesBeyondQuests: [
      itemSource('vendor', 'Vendor', 'gallery-merchant', 'Raam Lukress', {
        price: GALLERY_MIXED_COSTS,
      }),
    ],
  }),
  galleryItem('drop-location-only', 'Gallery Drop Location', {
    dropLocation: 'Dropped by the gallery guardian in the Hollow Vault.',
  }),
  galleryItem('crafted-one-line', 'Gallery Crafted Item', {
    sourcesBeyondQuests: [
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        recipes: [
          {
            ...GALLERY_RECIPE_BASE,
            name: 'Gallery Crafted Item',
            systemName: 'Gallery Forge',
            costLines: [createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 2)],
          },
        ],
      }),
    ],
  }),
  galleryItem('crafted-folded', 'Gallery Folded Recipe', {
    sourcesBeyondQuests: [
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        recipes: [
          {
            ...GALLERY_RECIPE_BASE,
            name: 'Gallery Folded Recipe',
            systemName: 'Gallery Forge',
            costLines: GALLERY_MIXED_COSTS,
          },
        ],
      }),
    ],
  }),
  galleryItem('crafted-merged', 'Gallery Shared Recipe Cost', {
    sourcesBeyondQuests: [
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        recipes: ['Gallery Warding', 'Gallery Power'].map((name) => ({
          ...GALLERY_RECIPE_BASE,
          name,
          systemName: 'Gallery Forge',
          costLines: [createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 2)],
        })),
      }),
    ],
  }),
  galleryItem('crafted-alternatives', 'Gallery Alternative Costs', {
    sourcesBeyondQuests: [
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        recipes: [1, 3].map((quantity) => ({
          ...GALLERY_RECIPE_BASE,
          name: 'Gallery Alternative Costs',
          systemName: 'Gallery Forge',
          costLines: [createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', quantity)],
        })),
      }),
    ],
  }),
  galleryItem('crafted-reason', 'Gallery Retired Recipe', {
    sourcesBeyondQuests: [
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        noRecipeReason: 'This older item is no longer crafted here.',
      }),
    ],
  }),
  galleryItem('crafted-consumed', 'Gallery Combined Item', {
    sourcesBeyondQuests: [
      itemSource('craftingSystem', 'Crafted at', 'gallery-forge', 'Gallery Forge', {
        recipes: [
          {
            ...GALLERY_RECIPE_BASE,
            name: 'Gallery Combined Item',
            systemName: 'Gallery Forge',
            consumedOutputs: 2,
          },
        ],
      }),
    ],
  }),
  galleryItem('clickies', 'Gallery Clickies', {
    equipmentSlot: 'Trinket',
    clickies: [
      {
        name: 'Corrupted Fire Blast',
        description:
          'Target: Foe, Directional, Breakable\nSchool: Evocation\nSpell Resistance: No\nDeals fire damage to a target with a cone shaped blast of fire. At higher charge\ntiers the blast is larger.\n\nCharge Tier 1: 4 to 10 + 1 to 2 per Artificer Level\nCharge Tier 2: 5 to 15 + 1 to 4 per Artificer Level',
      },
      {
        name: 'Curse Absorption',
        description: 'Curse Absorption: This effect absorbs curses targeted at the wearer.',
      },
      { name: 'Mystery', description: null },
    ],
  }),
]
const GALLERY_ITEM_BY_SLUG: ReadonlyMap<Slug, Item> = new Map(
  GALLERY_ITEMS.map((item) => [item.slug, item]),
)
const GALLERY_ITEM_LIST: ItemListDefinition = {
  slug: gallerySlug('heroic-shining-reliquary-weapons'),
  name: 'Heroic Shining Reliquary Weapons',
  items: [
    GALLERY_LONG_COST_ITEM,
    ...GALLERY_ITEMS.filter((item) => item.weaponStats || item.armorStats),
  ].map(({ slug, name }) => ({ slug, name })),
}
const GALLERY_ITEM_RULES: ItemRuleDefinition[] = [
  {
    slug: gallerySlug('attuned-weapons'),
    name: 'Gallery Attuned Weapons',
    requirement: 'Attuned',
    alternatives: [{ conditions: [{ fact: 'category', values: ['Weapon'] }] }],
    itemCount: 50,
  },
  {
    slug: gallerySlug('attuned-shields-or-orbs'),
    name: 'Gallery Attuned Shields or Orbs',
    requirement: 'Attuned',
    alternatives: [
      { conditions: [{ fact: 'category', values: ['Shield'] }] },
      { conditions: [{ fact: 'item_type', values: ['Orb'] }] },
    ],
    itemCount: 12,
  },
  {
    slug: gallerySlug('equipable-items'),
    name: 'Gallery Equipable Items',
    requirement: null,
    alternatives: [{ conditions: [] }],
    itemCount: 100,
  },
  GALLERY_ATTUNED_ARMOR,
]
const craftedItem = galleryItemBySlug(gallerySlug('crafted-one-line'))
export const GALLERY_LONG_UPGRADE = galleryItem(
  'long-upgrade',
  'Gallery Crafted Item, a Quarterstaff with a Name Long Enough to Wrap',
)
const GALLERY_RECIPES: Recipe[] = [
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Mixed Costs Recipe',
    outputs: [{ kind: 'item', slug: craftedItem.slug, name: craftedItem.name }],
    costLines: GALLERY_MIXED_COSTS,
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Augment Recipe',
    tier: 'heroic',
    recipeGroup: 'Prefix',
    outputs: [
      { kind: 'augment', slug: GALLERY_AUGMENTS[0].slug, name: GALLERY_AUGMENTS[0].name },
      {
        kind: 'socket',
        socket: {
          slotTypeSlug: gallerySlug('purple'),
          label: 'purple',
          kind: 'augment_socket',
          craftingSystem: null,
        },
      },
    ],
    costLines: [
      createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 2),
      createCostLine('item_rule', GALLERY_ITEM_RULES[0].slug, GALLERY_ITEM_RULES[0].name, 1),
      createCostLine('item_rule', GALLERY_ATTUNED_ARMOR.slug, GALLERY_ATTUNED_ARMOR.name, 1),
    ],
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Item Upgrade Recipe',
    tier: 'legendary',
    recipeGroup: 'Legendary set bonus',
    outputs: [
      {
        kind: 'setOption',
        item: { slug: craftedItem.slug, name: craftedItem.name },
        choiceNames: ['Gallery Warding', 'Gallery Power'],
        doesVaryByItem: false,
      },
    ],
    costLines: [
      createCostLine(
        'item',
        galleryItemBySlug(gallerySlug('legacy-craftable-ring')).slug,
        galleryItemBySlug(gallerySlug('legacy-craftable-ring')).name,
        1,
      ),
      createCostLine('vendor_currency', gallerySlug('tokens'), 'Gallery Tokens', 10),
      createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 5),
    ],
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Socket Recipe',
    tier: 'heroic',
    outputs: [
      {
        kind: 'socket',
        socket: {
          slotTypeSlug: gallerySlug('purple'),
          label: 'purple',
          kind: 'augment_socket',
          craftingSystem: null,
        },
      },
      {
        kind: 'socket',
        socket: {
          slotTypeSlug: gallerySlug('blue'),
          label: 'blue',
          kind: 'augment_socket',
          craftingSystem: null,
        },
      },
    ],
    costLines: [
      createCostLine('item_rule', GALLERY_ITEM_RULES[1].slug, GALLERY_ITEM_RULES[1].name, 1),
    ],
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Crafting Slot Recipe',
    outputs: [
      {
        kind: 'socket',
        socket: {
          slotTypeSlug: gallerySlug('upgradeable-item'),
          label: 'crafting: upgradeable item (gallery forge)',
          kind: 'crafting_slot',
          craftingSystem: { slug: gallerySlug('gallery-forge'), name: 'Gallery Forge' },
        },
      },
    ],
    costLines: [createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 7)],
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Ingredient Recipe',
    recipeGroup: 'Ingredient',
    outputs: [{ kind: 'ingredient', name: 'Gallery Ingot' }],
    costLines: [
      createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 3),
      createCostLine('item_list', GALLERY_ITEM_LIST.slug, GALLERY_ITEM_LIST.name, 2),
      createCostLine('vendor_currency', gallerySlug('tokens'), 'Gallery Tokens', 10),
    ],
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Shared Upgrade Recipe',
    outputs: [
      {
        kind: 'setOption',
        item: null,
        choiceNames: ['Gallery Warding', 'Gallery Power'],
        doesVaryByItem: false,
      },
    ],
    costLines: [createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 4)],
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Varying Upgrade Recipe',
    outputs: [
      {
        kind: 'setOption',
        item: null,
        choiceNames: ['Gallery Warding', 'Gallery Power'],
        doesVaryByItem: true,
      },
    ],
    costLines: [createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 6)],
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Five Outputs Recipe',
    outputs: skillAugments.map(({ slug, name }) => ({ kind: 'augment', slug, name })),
    costLines: [createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 8)],
  },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Seven Choices Recipe',
    outputs: [
      {
        kind: 'setOption',
        item: { slug: GALLERY_LONG_UPGRADE.slug, name: GALLERY_LONG_UPGRADE.name },
        choiceNames: [
          'Combustion +120',
          'Corrosion +120',
          'Glaciation +120',
          'Impulse +120',
          'Magnetism +120',
          'Radiance +120',
          'Resonance +120',
        ],
        doesVaryByItem: false,
      },
    ],
    costLines: [
      createCostLine('item_rule', GALLERY_ITEM_RULES[0].slug, GALLERY_ITEM_RULES[0].name, 1),
    ],
  },
  { ...GALLERY_RECIPE_BASE, name: 'Gallery Reset Recipe' },
  { ...GALLERY_RECIPE_BASE, name: 'Gallery Combined Outputs Recipe', consumedOutputs: 2 },
  {
    ...GALLERY_RECIPE_BASE,
    name: 'Gallery Unrestricted Recipe',
    costLines: [
      createCostLine('item_rule', GALLERY_ITEM_RULES[2].slug, GALLERY_ITEM_RULES[2].name, 1),
    ],
  },
]
export function galleryItemBySlug(slug: Slug): Item {
  const item = GALLERY_ITEM_BY_SLUG.get(slug)
  if (!item) throw new Error(`Unknown gallery item: ${slug}`)
  return item
}
const galleryDust = createCostLine('ingredient', gallerySlug('dust'), 'Gallery Dust', 2)
function galleryOfferItem(item: Item, price: CostLine): SourceItem {
  return {
    slug: item.slug,
    name: item.name,
    slot: item.equipmentSlot,
    minimumLevel: item.minimumLevel,
    isRareLoot: false,
    chest: null,
    tier: null,
    price: [price],
  }
}
function galleryLootAugment({ slug, name, minimumLevel }: AugmentDetail): SourceAugment {
  return { slug, name, minimumLevel, isRareLoot: false, chest: null, price: [] }
}

const [sharedItem] = GALLERY_ITEMS
const questOffers: VendorOffers[] = [
  {
    vendor: { slug: gallerySlug('hollow-smith'), name: 'Hollow Smith' },
    items: GALLERY_ITEMS.slice(0, 5).map((item) => galleryOfferItem(item, galleryDust)),
    augments: [{ ...galleryLootAugment(GALLERY_AUGMENTS[2]), price: [galleryDust] }],
  },
  {
    vendor: { slug: gallerySlug('relic-exchange'), name: 'Relic Exchange' },
    items: [
      galleryOfferItem(
        sharedItem,
        createCostLine('item_list', GALLERY_ITEM_LIST.slug, GALLERY_ITEM_LIST.name, 3),
      ),
    ],
    augments: [],
  },
]
const festivalOffers: VendorOffers[] = [
  {
    vendor: { slug: gallerySlug('festival-trader'), name: 'Festival Trader' },
    items: GALLERY_ITEMS.slice(0, 2).map((item) => galleryOfferItem(item, galleryDust)),
    augments: [],
  },
]

export const GALLERY_SELLER_QUEST: QuestDetail = {
  slug: gallerySlug('hollow-market'),
  name: 'The Hollow Market',
  pack: 'Gallery Pack',
  patron: null,
  level: 12,
  epicLevel: null,
  isRaid: false,
  items: [
    {
      slug: sharedItem.slug,
      name: sharedItem.name,
      slot: sharedItem.equipmentSlot,
      minimumLevel: sharedItem.minimumLevel,
    },
  ],
  augments: GALLERY_AUGMENTS.slice(0, 2).map(({ slug, name, minimumLevel }) => ({
    slug,
    name,
    minimumLevel,
  })),
  vendorOffers: questOffers,
}

export const GALLERY_PLACE_VENDORS: SourceDetail[] = [
  ...questOffers.map((offers) => ({
    ...offers,
    quest: { slug: GALLERY_SELLER_QUEST.slug, name: GALLERY_SELLER_QUEST.name },
    event: null,
  })),
  ...festivalOffers.map((offers) => ({
    ...offers,
    event: { slug: festival.slug!, name: festival.name },
    quest: null,
  })),
].map(({ vendor, items, augments, quest, event }) => ({
  ...gallerySourceDetail('vendor', vendor.slug, vendor.name),
  quest,
  event,
  items,
  augments,
  itemLists: items.some((item) => item.price.some((line) => line.kind === 'item_list'))
    ? [GALLERY_ITEM_LIST]
    : [],
}))

export function gallerySourceDetail(
  kind: SourceDetail['kind'],
  slug: Slug,
  name: string,
): SourceDetail {
  const carriers = GALLERY_ITEMS.flatMap((item) => {
    const source = [...item.adventurePackDrops, ...item.sourcesBeyondQuests].find(
      (source) => source.kind === kind && source.slug === slug,
    )
    return source ? [{ item, source }] : []
  })
  const isFestival = kind === 'event' && slug === festival.slug
  const isPack = kind === 'adventurePack' && slug === gallerySlug('gallery-pack')
  const vendorOffers = isFestival ? festivalOffers : []
  const augments = isFestival
    ? GALLERY_AUGMENTS.slice(0, 2).map(galleryLootAugment)
    : isPack
      ? [{ ...galleryLootAugment(GALLERY_AUGMENTS[0]), chest: 'end chest', isRareLoot: true }]
      : []
  const items = carriers.map(({ item, source }) => ({
    slug: item.slug,
    name: item.name,
    slot: item.equipmentSlot,
    minimumLevel: item.minimumLevel,
    isRareLoot: source.isRareLoot,
    chest: source.chest,
    price: source.price,
    tier: null,
    pack: null,
  }))
  function eventCount(collection: 'items' | 'augments'): number | null {
    if (kind !== 'event') return null
    const given = collection === 'items' ? items : augments
    const sold = vendorOffers.flatMap((offer) => offer[collection])
    return new Set([...given, ...sold].map((product) => product.slug)).size
  }
  return {
    kind,
    slug,
    name,
    items,
    augments,
    vendorOffers,
    itemCount: eventCount('items'),
    augmentCount: eventCount('augments'),
    pack: kind === 'questChain' ? 'Gallery Pack' : null,
    isFreeToPlay: kind === 'adventurePack' ? false : null,
    quest: null,
    event: null,
    npc: kind === 'vendor' ? 'Raam Lukress' : null,
    location: kind === 'vendor' ? 'Blue Water Inn' : null,
    ingredientCount: kind === 'craftingSystem' ? 4 : null,
    quests:
      kind === 'questChain' || kind === 'saga'
        ? [{ slug: gallerySlug('delvers-hollow'), name: "Delver's Hollow", level: 12 }]
        : [],
    recipes:
      kind === 'craftingSystem' && slug === gallerySlug('gallery-forge') ? GALLERY_RECIPES : [],
    itemLists:
      kind === 'vendor' && slug === gallerySlug('gallery-merchant')
        ? [
            GALLERY_ITEM_LIST,
            {
              ...GALLERY_LONG_ITEM_LIST,
              items: GALLERY_ITEMS.map(({ slug, name }) => ({ slug, name })),
            },
          ]
        : kind === 'craftingSystem' && slug === gallerySlug('gallery-forge')
          ? [GALLERY_ITEM_LIST]
          : [],
    itemRules:
      kind === 'craftingSystem' && slug === gallerySlug('gallery-forge')
        ? GALLERY_ITEM_RULES
        : kind === 'vendor' && slug === gallerySlug('gallery-merchant')
          ? [GALLERY_ITEM_RULES[0], GALLERY_ATTUNED_ARMOR]
          : [],
  }
}
