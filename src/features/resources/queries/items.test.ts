import { fetchItemPage, DEFAULT_ITEM_MATCH_SOURCES, EMPTY_ITEM_FILTERS } from './itemList'
import {
  fetchWeaponAbilities,
  fetchItemMaterials,
  fetchSocketTypes,
  fetchCraftingSystemVocabulary,
  fetchAdventurePackNames,
  fetchEffectVocabulary,
  fetchEquipmentSlotNames,
  fetchItem,
  fetchRaidQuests,
  toAugmentSummary,
  toItem,
  toItemSummary,
  itemSlots,
} from './items'
import abilityPage from './fixtures/weapon-abilities.json'
import materialPage from './fixtures/item-materials.json'
import socketPage from './fixtures/augment-slot-types-filter-families.json'
import craftingPage from './fixtures/crafting-systems.json'
import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  slugFromPathSegment,
  type ApiAugment,
  type ApiCostLine,
  type ApiEntityReference,
  type ApiItemDetail,
  type ApiItemRow,
} from '../../../lib/api'
import { legacyApiAnswer } from '../../../test/legacyApiAnswer'
import { apiFixture } from '../../../test/apiFixture'
import starterItemResponse from './fixtures/item-aegis-of-the-deep.json'
import twoSetItemResponse from './fixtures/item-barbettes-bracers.json'
import recipeAugmentResponse from './fixtures/augment-alluring-elocution.json'
import pricedItemResponse from './fixtures/item-barovian-handwraps.json'

import capturedItemResponse from './fixtures/item-stolen-necklace-level-25.json'
import capturedWeaponResponse from './fixtures/item-greatsword-of-the-fallen-age.json'
import capturedRuneArmResponse from './fixtures/item-rune-arm-of-the-great-decay.json'
import capturedShieldResponse from './fixtures/item-tower-shield-of-the-fallen-age.json'
import capturedAugmentResponse from './fixtures/augment-solar-gem-of-physical-resistance-rating-heroic.json'
import effectPageResponse from './fixtures/effects-page.json'
import collectiveSightResponse from './fixtures/item-legendary-collective-sight.json'
import slaveLordsSymbolResponse from './fixtures/item-legendary-symbol-of-the-slave-lords.json'
import magistratesScepterResponse from './fixtures/item-magistrates-scepter-level-28.json'
import untoldCrackResponse from './fixtures/item-untold-crack-in-the-sky.json'
import gemOfManyFacetsResponse from './fixtures/item-gem-of-many-facets.json'
import titanControlMatrixResponse from './fixtures/item-titan-control-matrix.json'
import slaveLordsAugmentsResponse from './fixtures/augments-page-slavelords-set-bonus.json'
import greensteelAugmentsResponse from './fixtures/augments-page-greensteel-charisma.json'
import blueChoices from './fixtures/augments-picker-blue.json'
import blueAugmentsResponse from './fixtures/augments-page-blue-defense.json'
import purpleAugmentsResponse from './fixtures/augments-page-purple-socket.json'
import raidsResponse from './fixtures/quests-page-raids.json'

const twoSetItem = apiFixture(twoSetItemResponse)
const pricedItem = apiFixture(pricedItemResponse)
const capturedItem = apiFixture(capturedItemResponse)
const capturedWeapon = apiFixture(capturedWeaponResponse)
const capturedRuneArm = apiFixture(capturedRuneArmResponse)
const capturedShield = apiFixture(capturedShieldResponse)
const capturedAugment = apiFixture(capturedAugmentResponse)
const effectPage = apiFixture(effectPageResponse)
const socketItems = [
  collectiveSightResponse,
  slaveLordsSymbolResponse,
  magistratesScepterResponse,
  untoldCrackResponse,
  gemOfManyFacetsResponse,
  titanControlMatrixResponse,
].map(apiFixture)
afterEach(() => {
  vi.restoreAllMocks()
})
function expectedCraftingSystem(system: ApiEntityReference | null): ApiEntityReference | null {
  return system ? { slug: system.slug, name: system.name } : null
}

function createApiItemRow(overrides: Partial<ApiItemRow> = {}): ApiItemRow {
  return {
    slug: slugFromPathSegment('test-1')!,
    name: 'Bloodstone',
    sets: [],
    slot: 'Trinket',
    category: 'Jewelry',
    item_type: null,
    minimum_level: 12,
    enhancement_bonus: null,
    icon: 'Trinket_1',
    pack: 'Vault of Night',
    is_raid: true,
    is_rare: false,
    is_legacy: false,
    matched: null,
    ...overrides,
  }
}
const API_ITEM_DETAIL: ApiItemDetail = {
  notes: [],
  slug: slugFromPathSegment('test-7')!,
  name: 'Sireth, Spear of the Sky',
  slot: 'Main Hand',
  category: 'Weapon',
  item_type: 'Quarterstaff',
  minimum_level: 23,
  enhancement_bonus: 7,
  material: 'Steel',
  race_required: null,
  icon: 'Quarterstaff_6a',
  description: 'A spear.',
  drop_location: 'Caught in the Web, End Chest',
  accepts_sentience: true,
  is_minor_artifact: false,
  wiki_url: 'https://ddowiki.com/page/Item:Sireth,_Spear_of_the_Sky',
  is_legacy: false,
  weapon: {
    weapon_type: 'Quarterstaff',
    proficiency: 'Simple',
    handedness: 'Two-handed',
    damage: '3.6[1d10] + 7 Good, Magic, Pierce, Slash',
    critical: '16-20 / x2',
    base_dice_count: 1,
    base_dice_sides: 10,
    base_dice_bonus: null,
    damage_multiplier: 3.6,
    critical_threat_range: 5,
    critical_multiplier: 2,
    attack_abilities: ['Strength'],
    damage_abilities: ['Strength'],
    dr_bypass: ['Good', 'Magic', 'Pierce', 'Slash'],
  },
  armor: null,
  modifiers: [],
  effects: [
    {
      notes: [],
      effect_slug: slugFromPathSegment('test-9')!,
      name: 'Supreme Good',
      verbose_name: 'Supreme Good',
      description: 'Smites.',
      value: null,
      value2: null,
      bonus_type: null,
      tier: null,
      bonuses: [],
      damage: [],
    },
  ],
  augment_sockets: [
    { sort_order: 1, slot_type_slug: slugFromPathSegment('test-1')!, label: 'red' },
  ],
  random_effects: [],
  crafting_slots: [
    {
      sort_order: 0,
      slot_type_slug: slugFromPathSegment('test-4')!,
      option_set_slug: slugFromPathSegment('test-4-options')!,
      label: 'crafting: attuned to heroism 1',
      name: 'Attuned to heroism',
      crafting_system: null,
      not_crafting_reason: 'Legacy upgrade',
      options: [
        {
          name: 'Planar Conflux',
          description: null,
          min_level: 23,
          effects: [],
          grants_sockets: [],
          sets: [],
          crafting: [],
          no_recipe_reasons: [],
        },
      ],
    },
  ],
  clickies: [
    {
      name: 'Acid Shot',
      clickie_slug: slugFromPathSegment('test-2')!,
      spell_slug: null,
      description: 'Shoots acid.',
      icon: null,
    },
  ],
  sets: [{ slug: slugFromPathSegment('test-5')!, name: 'Eminence of Winter', icon: null }],
  quests: [
    {
      slug: slugFromPathSegment('test-11')!,
      name: 'Caught in the Web',
      level: 20,
      epic_level: null,
      is_raid: true,
      is_rare: true,
      pack: 'Web of Chaos',
      patron: 'The Twelve',
      loot_type: 'raid',
      is_free_to_play: false,
      difficulties: ['normal', 'hard', 'elite'],
      chest: 'raid warded chest',
    },
  ],
  quest_chains: [
    {
      slug: slugFromPathSegment('test-3')!,
      name: 'The Lost Seekers',
      is_rare: true,
      wiki_url: 'https://ddowiki.com/page/The_Lost_Seekers',
    },
  ],
  sagas: [
    {
      slug: slugFromPathSegment('test-1')!,
      name: 'Masterminds of Sharn',
      tier: 'epic',
      is_rare: false,
      wiki_url: 'https://ddowiki.com/page/Masterminds_of_Sharn_(saga)',
    },
    {
      slug: slugFromPathSegment('test-1')!,
      name: 'Masterminds of Sharn',
      tier: 'legendary',
      is_rare: true,
      wiki_url: null,
    },
  ],
  adventure_packs: [],
  crafting_systems: [],
  challenge_packs: [],
  vendors: [],
  events: [],
  starter_rewards: [],
  sources: [],
}
describe('mappers', () => {
  it('reports a missing item field with the item path', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () => new Response(JSON.stringify({ ...capturedItem, augment_sockets: undefined })),
    )
    await expect(fetchItem(slugFromPathSegment('test-7716')!)).rejects.toMatchObject({
      kind: 'api-response',
      message: expect.stringContaining('/v1/items/test-7716: augment_sockets'),
    })
  })
  it('reports a missing item scalar instead of showing an incomplete detail', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () => new Response(JSON.stringify({ ...capturedItem, slot: undefined })),
    )
    await expect(fetchItem(slugFromPathSegment('test-7716')!)).rejects.toMatchObject({
      kind: 'api-response',
      message: expect.stringContaining('/v1/items/test-7716: slot'),
    })
  })
  it('reports a malformed list row with the list path and field', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            total: 1,
            limit: 200,
            offset: 0,
            items: [{ slug: slugFromPathSegment('test-1')! }],
          }),
        ),
    )
    await expect(
      fetchItemPage(EMPTY_ITEM_FILTERS, '', DEFAULT_ITEM_MATCH_SOURCES),
    ).rejects.toMatchObject({
      kind: 'api-response',
      message: expect.stringContaining('/v1/items: items[0].name'),
    })
  })
  it('reports a malformed filter vocabulary row with its path and field', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          total: 1,
          limit: 10000,
          offset: 0,
          adventure_packs: [{ slug: slugFromPathSegment('test-1')!, is_free_to_play: false }],
        }),
      ),
    )
    await expect(fetchAdventurePackNames()).rejects.toMatchObject({
      kind: 'api-response',
      message: expect.stringContaining('/v1/adventure-packs: adventure_packs[0].name'),
    })
  })
  it('maps captured item values and modifier fields from the API response', () => {
    const item = toItem(capturedItem as ApiItemDetail)
    expect(item.effects[0].bonuses[0]).toMatchObject({ statName: 'Charisma', value: 8 })
    expect(item.modifiers).toEqual([])
    const diceModifier = capturedAugment.modifiers[0]
    const itemWithModifier = toItem({
      ...(capturedItem as ApiItemDetail),
      modifiers: [
        { ...diceModifier, dice_number: [2], dice_sides: [6], dice_bonus: [3], damage: 'Fire' },
      ],
    })
    expect(itemWithModifier.modifiers[0]).toMatchObject({
      diceNumber: [2],
      diceSides: [6],
      diceBonus: [3],
      damage: 'Fire',
    })
  })
  it('toItemSummary renames the API columns the picker reads', () => {
    expect(toItemSummary(createApiItemRow())).toEqual({
      slug: slugFromPathSegment('test-1')!,
      name: 'Bloodstone',
      equipmentSlot: 'Trinket',
      category: 'Jewelry',
      minimumLevel: 12,
      pack: 'Vault of Night',
      isRaidLoot: true,
      isRareLoot: false,
      isLegacy: false,
      matched: null,
    })
  })
  it('toItemSummary and toItem carry the legacy flag', () => {
    expect(toItemSummary(createApiItemRow({ is_legacy: true })).isLegacy).toBe(true)
    expect(toItem({ ...API_ITEM_DETAIL, is_legacy: true }).isLegacy).toBe(true)
    expect(toItem(API_ITEM_DETAIL).isLegacy).toBe(false)
  })
  it('toItemSummary carries the rare-loot flag', () => {
    expect(toItemSummary(createApiItemRow({ is_rare: true })).isRareLoot).toBe(true)
  })
  it.each(socketItems)('maps every collection and its choices from $slug', (response) => {
    const item = toItem(response as ApiItemDetail)
    for (const [wireKey, siteKey, kind] of [
      ['augment_sockets', 'augmentSockets', 'augment_socket'],
      ['crafting_slots', 'craftingSlots', 'crafting_slot'],
      ['random_effects', 'randomEffects', 'random_effect'],
    ] as const) {
      const slots = response[wireKey]
      expect(item[siteKey]).toHaveLength(slots.length)
      slots.forEach((slot, index) => {
        const mapped = item[siteKey][index]
        expect(mapped).toMatchObject({
          kind,
          label: slot.slot_type.name,
          sortOrder: slot.sort_order,
          slotTypeSlug: slot.slot_type.slug,
        })
        if (wireKey === 'crafting_slots') {
          const system = response.crafting_slots[index].crafting_system
          expect(mapped.craftingSystem).toEqual(expectedCraftingSystem(system))
        }
        if (wireKey === 'augment_sockets') return
        const optionsSlot = response[wireKey][index]
        expect(mapped.optionSetSlug).toBe(optionsSlot.option_set?.slug ?? null)
        expect(mapped.options).toHaveLength(optionsSlot.options.length)
        optionsSlot.options.forEach((option, position) => {
          const choice = mapped.options[position]
          expect(choice).toMatchObject({
            name: option.name,
            description: option.description,
            minimumLevel: option.min_level,
            sets: option.sets.map(({ slug, name }) => ({ slug, name })),
            noRecipeReason: option.no_recipe_reasons[0]?.no_recipe_reason ?? null,
            grantedSockets: option.grants_sockets.map((grant) => ({
              slotTypeSlug: grant.slug,
              label: grant.name,
              kind: grant.kind,
              craftingSystem: expectedCraftingSystem(grant.crafting_system),
            })),
          })
          expect(
            choice.effects.map(({ slug, name, sortOrder, value }) => ({
              slug,
              name,
              sortOrder,
              value,
            })),
          ).toEqual(
            option.effects.map((effect, sortOrder) => ({
              slug: effect.effect.slug,
              name: effect.name,
              sortOrder,
              value: effect.value ?? null,
            })),
          )
          expect(
            choice.recipes.map((recipe) => ({
              name: recipe.name,
              system: recipe.systemName,
              cost: recipe.costLines,
            })),
          ).toEqual(
            option.crafting.map((recipe) => ({
              name: recipe.option,
              system: recipe.system.name,
              cost: recipe.cost.map(({ kind, slug, name, quantity }) => ({
                kind,
                slug,
                name,
                quantity,
              })),
            })),
          )
        })
      })
    }
  })
  it.each([
    'slot_type_slug',
    'label',
    'sort_order',
    'name',
    'crafting_system',
    'option_set_slug',
    'options',
    'not_crafting_reason',
  ])('rejects a legacy crafting slot without %s', (field) => {
    const response = legacyApiAnswer(socketItems[0]) as ApiItemDetail
    Reflect.deleteProperty(response.crafting_slots[0], field)
    expect(() => toItem(response)).toThrow(`crafting_slots[0].${field}`)
  })
  it.each(['effects', 'grants_sockets', 'sets', 'crafting', 'no_recipe_reasons'])(
    'rejects a captured option without %s',
    (field) => {
      const response = structuredClone(socketItems[0])
      Reflect.deleteProperty(response.crafting_slots[0].options[0], field)
      expect(() => toItem(response as ApiItemDetail)).toThrow(
        `crafting_slots[0].options[0].${field}`,
      )
    },
  )
  it.each([
    ['two reasons', (reason: object) => [reason, reason], ''],
    ['a reason without its text', () => [{}], '[0].no_recipe_reason'],
  ] as const)('rejects a captured option with %s', (_case, invalidReasons, field) => {
    const response = apiFixture(structuredClone(titanControlMatrixResponse))
    const [option] = response.crafting_slots[0].options
    Reflect.set(option, 'no_recipe_reasons', invalidReasons(option.no_recipe_reasons[0]))
    expect(() => toItem(response as ApiItemDetail)).toThrow(
      `crafting_slots[0].options[0].no_recipe_reasons${field}`,
    )
  })
  it('toItem nests every satellite the detail pane renders', () => {
    const item = toItem(API_ITEM_DETAIL)
    expect(item.equipmentSlot).toBe('Main Hand')
    expect(item.enhancementBonus).toBe(7)
    expect(item.sets).toEqual(API_ITEM_DETAIL.sets)
    expect(item.weaponStats?.damageReductionBypasses).toHaveLength(4)
    expect(item.armorStats).toBeNull()
    expect(item.effects[0]).toEqual({
      notes: [],
      slug: slugFromPathSegment('test-9')!,
      name: 'Supreme Good',
      verboseName: 'Supreme Good',
      description: 'Smites.',
      bonusType: null,
      value: null,
      value2: null,
      tier: null,
      bonuses: [],
      damage: [],
      sortOrder: 0,
    })
    expect(itemSlots(item)[0].options[0].name).toBe('Planar Conflux')
    expect(item.clickies).toEqual([{ name: 'Acid Shot', description: 'Shoots acid.' }])
    expect(item.quests[0]).toEqual({
      slug: slugFromPathSegment('test-11')!,
      name: 'Caught in the Web',
      level: 20,
      epicLevel: null,
      pack: 'Web of Chaos',
      patron: 'The Twelve',
      rewardLabel: null,
      raidLabel: null,
      isRaid: true,
      isRareLoot: true,
      isFreeToPlay: false,
      chests: ['raid warded chest'],
    })
  })
  it('carries heroic and epic quest levels from a captured item response', () => {
    expect(toItem(capturedItem as ApiItemDetail).quests[0]).toMatchObject({
      level: 16,
      epicLevel: 26,
    })
  })
  it('maps the structured weapon fields from an API item detail', () => {
    expect(toItem({ ...capturedWeapon, effects: [] } as ApiItemDetail).weaponStats).toMatchObject({
      baseDiceCount: 2,
      baseDiceSides: 6,
      baseDiceBonus: null,
      damageMultiplier: 1.6,
      criticalThreatRange: 2,
      criticalMultiplier: 2,
      attackAbilities: capturedWeapon.weapon.attack_abilities,
      damageAbilities: capturedWeapon.weapon.damage_abilities,
      damageReductionBypasses: ['Chaotic', 'Evil', 'Good', 'Lawful', 'Magic', 'Slash'],
    })
  })
  it('preserves empty ability lists from a captured weapon', () => {
    expect(capturedRuneArm.weapon.attack_abilities).toHaveLength(0)
    expect(capturedRuneArm.weapon.damage_abilities).toHaveLength(0)
    expect(toItem(capturedRuneArm as ApiItemDetail).weaponStats).toMatchObject({
      attackAbilities: capturedRuneArm.weapon.attack_abilities,
      damageAbilities: capturedRuneArm.weapon.damage_abilities,
    })
  })
  it.each(['attack_abilities', 'damage_abilities'])(
    'rejects null or missing %s instead of treating it as an empty list',
    (field) => {
      for (const invalidValue of [null, undefined]) {
        const response = structuredClone(capturedRuneArm)
        Reflect.set(response.weapon, field, invalidValue)
        expect(() => toItem(response as ApiItemDetail)).toThrow(`weapon.${field}`)
      }
    },
  )
  it('maps a captured shield with both armor and weapon blocks as a shield', () => {
    const item = toItem({ ...capturedShield, effects: [] } as ApiItemDetail)
    expect(item.category).toBe('Shield')
    expect(item.weaponStats).toMatchObject({ weaponType: 'Tower Shield' })
    expect(item.armorStats).toMatchObject({
      armorType: 'Shield',
      shieldBonus: 17,
      maximumDexterityBonus: 2,
      damageReduction: 13,
    })
  })
  it('toItem carries the quest chains and sagas whose end reward offers the item', () => {
    const item = toItem(API_ITEM_DETAIL)
    expect(item.questChains).toEqual([
      {
        slug: slugFromPathSegment('test-3')!,
        name: 'The Lost Seekers',
        lootLabel: null,
        isRareLoot: true,
        wikiUrl: 'https://ddowiki.com/page/The_Lost_Seekers',
      },
    ])
    expect(item.sagas).toEqual([
      {
        slug: slugFromPathSegment('test-1')!,
        name: 'Masterminds of Sharn',
        lootLabel: null,
        tier: 'epic',
        isRareLoot: false,
        wikiUrl: 'https://ddowiki.com/page/Masterminds_of_Sharn_(saga)',
      },
      {
        slug: slugFromPathSegment('test-1')!,
        name: 'Masterminds of Sharn',
        lootLabel: null,
        tier: 'legendary',
        isRareLoot: true,
        wikiUrl: null,
      },
    ])
  })
  it('toItem carries the adventure packs that drop the item anywhere in the pack', () => {
    const item = toItem({
      ...API_ITEM_DETAIL,
      adventure_packs: [
        {
          slug: slugFromPathSegment('test-25')!,
          name: 'The Isle of Dread',
          loot_type: 'chest',
          chest: 'any legendary chest',
          is_rare: true,
          wiki_url: 'https://ddowiki.com/page/The_Isle_of_Dread',
        },
        {
          slug: slugFromPathSegment('test-40')!,
          name: 'Magic of Myth Drannor',
          loot_type: 'chest',
          chest: null,
          is_rare: false,
          wiki_url: null,
        },
      ],
    })
    expect(item.adventurePackDrops).toEqual([
      {
        kind: 'adventurePack',
        lootLabel: null,
        slug: slugFromPathSegment('test-25')!,
        key: 'adventurePack-test-25-0',
        name: 'The Isle of Dread',
        vendorLocation: null,
        price: [],
        recipes: [],
        noRecipeReason: null,
        chest: 'any legendary chest',
        characterLevel: null,
        isRareLoot: true,
        wikiUrl: 'https://ddowiki.com/page/The_Isle_of_Dread',
      },
      {
        kind: 'adventurePack',
        lootLabel: null,
        slug: slugFromPathSegment('test-40')!,
        key: 'adventurePack-test-40-1',
        name: 'Magic of Myth Drannor',
        vendorLocation: null,
        price: [],
        recipes: [],
        noRecipeReason: null,
        chest: null,
        characterLevel: null,
        isRareLoot: false,
        wikiUrl: null,
      },
    ])
    expect(item.sourcesBeyondQuests).toEqual([])
  })
  it('toItem lists challenge packs, vendors, events and starter gear as sources beyond quests', () => {
    const item = toItem({
      ...API_ITEM_DETAIL,
      challenge_packs: [
        {
          slug: slugFromPathSegment('test-62')!,
          name: 'Secrets of the Artificers',
          is_rare: true,
          wiki_url: 'https://ddowiki.com/page/Secrets_of_the_Artificers',
        },
      ],
      vendors: [
        {
          slug: slugFromPathSegment('test-1')!,
          name: 'Morten Edgewright',
          location: 'The Harbor',
          quest: null,
          event: null,
          price: pricedItem.vendors[0].price as ApiCostLine[],
          is_rare: false,
          wiki_url: null,
        },
      ],
      events: [
        {
          slug: slugFromPathSegment('test-4')!,
          name: 'The Night Revels',
          is_rare: false,
          wiki_url: 'https://ddowiki.com/page/The_Night_Revels',
        },
      ],
      sources: (apiFixture(starterItemResponse) as ApiItemDetail).sources.filter(
        (source) => source.kind === 'starter',
      ),
      starter_rewards: starterItemResponse.starter_rewards,
    })
    expect(item.sourcesBeyondQuests).toEqual([
      {
        kind: 'challengePack',
        lootLabel: null,
        slug: slugFromPathSegment('test-62')!,
        key: 'challengePack-test-62',
        name: 'Secrets of the Artificers',
        vendorLocation: null,
        price: [],
        recipes: [],
        noRecipeReason: null,
        chest: null,
        characterLevel: null,
        isRareLoot: true,
        wikiUrl: 'https://ddowiki.com/page/Secrets_of_the_Artificers',
      },
      {
        kind: 'vendor',
        lootLabel: null,
        slug: slugFromPathSegment('test-1')!,
        key: 'vendor-test-1',
        name: 'Morten Edgewright',
        vendorLocation: 'The Harbor',
        price: pricedItem.vendors[0].price.map(({ kind, slug, name, quantity }) => ({
          kind,
          slug,
          name,
          quantity,
        })),
        recipes: [],
        noRecipeReason: null,
        chest: null,
        characterLevel: null,
        isRareLoot: false,
        wikiUrl: null,
      },
      {
        kind: 'event',
        lootLabel: null,
        slug: slugFromPathSegment('test-4')!,
        key: 'event-test-4',
        name: 'The Night Revels',
        vendorLocation: null,
        price: [],
        recipes: [],
        noRecipeReason: null,
        chest: null,
        characterLevel: null,
        isRareLoot: false,
        wikiUrl: 'https://ddowiki.com/page/The_Night_Revels',
      },
      {
        kind: 'starter',
        lootLabel: null,
        slug: null,
        key: 'starter-15',
        name: starterItemResponse.sources.find((source) => source.kind === 'starter')!.name,
        vendorLocation: null,
        price: [],
        recipes: [],
        noRecipeReason: null,
        chest: null,
        characterLevel: 15,
        isRareLoot: false,
        wikiUrl: null,
      },
    ])
  })
  it('uses the served starter name even when the wording for the same level changes', () => {
    const captured = apiFixture(starterItemResponse) as ApiItemDetail
    const previousName = 'Advance to level 15'
    const item = toItem({
      ...captured,
      sources: captured.sources.map((source) =>
        source.kind === 'starter' ? { ...source, name: previousName } : source,
      ),
    })
    expect(item.sourcesBeyondQuests.find((source) => source.kind === 'starter')?.name).toBe(
      previousName,
    )
  })
  it('toItem gives an item with only quest sources no sources beyond quests', () => {
    expect(toItem(API_ITEM_DETAIL).sourcesBeyondQuests).toEqual([])
  })
  function questSource(
    quest: ApiItemDetail['quests'][number],
    lootLabel: string | null,
  ): ApiItemDetail['sources'][number] {
    return {
      ...quest,
      kind: 'quest',
      loot_label: lootLabel,
      tier: null,
      character_level: null,
      location: null,
      quest: null,
      event: null,
      price: [],
      wiki_url: null,
    }
  }
  it('toItem groups the loot rows of one quest into one quest with every source', () => {
    const chestDrop = {
      ...API_ITEM_DETAIL.quests[0],
      is_raid: false,
      is_rare: false,
      loot_type: 'chest',
      chest: 'end chest',
    }
    const endReward = { ...chestDrop, loot_type: 'reward', is_rare: true, chest: null }
    const item = toItem({
      ...API_ITEM_DETAIL,
      quests: [chestDrop, endReward],
      sources: [questSource(endReward, 'End reward'), questSource(chestDrop, null)],
    })
    expect(item.quests).toHaveLength(1)
    expect(item.quests[0]).toMatchObject({
      slug: slugFromPathSegment('test-11')!,
      chests: ['end chest'],
      rewardLabel: 'End reward',
      isRareLoot: true,
      isRaid: false,
    })
  })
  it('toItem marks a grouped quest raid when any of its loot rows is a raid drop', () => {
    const raidDrop = { ...API_ITEM_DETAIL.quests[0], is_rare: false }
    const endReward = { ...raidDrop, is_raid: false, loot_type: 'reward', chest: null }
    expect(
      toItem({
        ...API_ITEM_DETAIL,
        quests: [endReward, raidDrop],
        sources: [questSource(raidDrop, 'Raid'), questSource(endReward, 'End reward')],
      }).quests[0],
    ).toMatchObject({
      isRaid: true,
      isRareLoot: false,
      rewardLabel: 'End reward',
      raidLabel: 'Raid',
      chests: ['raid warded chest'],
    })
  })
  it.each(
    [
      ...slaveLordsAugmentsResponse.augments,
      ...greensteelAugmentsResponse.augments,
      ...blueAugmentsResponse.augments,
      ...blueChoices.augments,
      ...purpleAugmentsResponse.augments,
    ].map(apiFixture),
  )('maps captured augment socket choices from $slug', (response) => {
    const augment = toAugmentSummary(response as ApiAugment)
    expect(augment).toMatchObject({
      description: response.description,
      sets: response.sets.map(({ slug, name }) => ({ slug, name })),
      doesSuppressItemSets: response.suppress_set_bonus,
      grantedSockets: response.grants_sockets.map((socket) => ({
        slotTypeSlug: socket.slug,
        label: socket.name,
        kind: socket.kind,
        craftingSystem: expectedCraftingSystem(socket.crafting_system),
      })),
    })
    expect(augment.effects.map(({ slug, name, value }) => ({ slug, name, value }))).toEqual(
      response.effects.map((effect) => ({
        slug: effect.effect.slug,
        name: effect.name,
        value: effect.value ?? null,
      })),
    )
    expect(augment.recipes.map(({ name }) => name)).toEqual(
      response.crafting.map(({ option }) => option),
    )
  })
  it.each(['description', 'effects', 'grants_sockets', 'sets', 'suppress_set_bonus'])(
    'rejects a captured augment without %s',
    (field) => {
      const response = apiFixture(structuredClone(blueAugmentsResponse.augments[0]))
      Reflect.deleteProperty(response, field)
      expect(() => toAugmentSummary(response as ApiAugment)).toThrow(field)
    },
  )
  it('toAugmentSummary keeps the augment identity and slots', () => {
    const a: ApiAugment = {
      slug: slugFromPathSegment('test-2')!,
      name: 'Silverscale',
      family: 'DinosaurBone',
      description: null,
      min_level: 31,
      icon: null,
      slots: ['isle of dread: scale (armor)'],
      effects: [
        {
          ...capturedAugment.effects[0],
          verbose_name: 'Healing Amplification +56',
        } as ApiAugment['effects'][number],
      ],
      crafting: [],
      grants_sockets: [],
      sets: [],
      suppress_set_bonus: false,
    }
    expect(toAugmentSummary(a)).toMatchObject({
      slug: slugFromPathSegment('test-2')!,
      name: 'Silverscale',
      minimumLevel: 31,
      slots: ['isle of dread: scale (armor)'],
      recipes: [],
    })
  })
  it('toAugmentSummary keeps each captured recipe with its system, tier and cost lines', () => {
    const augment = apiFixture(recipeAugmentResponse)
    expect(toAugmentSummary(augment as ApiAugment).recipes).toEqual(
      augment.crafting.map((recipe) => ({
        name: recipe.option,
        systemName: recipe.system.name,
        tier: recipe.tier,
        recipeGroup: recipe.recipe_group,
        outputs: [],
        consumedOutputs: recipe.consumed_outputs,
        costLines: recipe.cost.map(({ kind, slug, name, quantity }) => ({
          kind,
          slug,
          name,
          quantity,
        })),
      })),
    )
  })
})
describe('fetchers', () => {
  function mockFetchResponse(responseBody: unknown): void {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify(responseBody), { status: 200 })),
    )
  }
  it('maps the captured weapon-abilities vocabulary in served order', async () => {
    mockFetchResponse(abilityPage)
    await expect(fetchWeaponAbilities()).resolves.toEqual(abilityPage.weapon_abilities)
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
    expect(url.pathname).toBe('/v1/weapon-abilities')
  })
  it('maps the captured item-materials vocabulary in served order', async () => {
    mockFetchResponse(materialPage)
    await expect(fetchItemMaterials()).resolves.toEqual(materialPage.item_materials)
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
    expect(url.pathname).toBe('/v1/item-materials')
  })
  it.each([undefined, 'invalid', {}, { slug: 42, name: 'System' }, { slug: 'system', name: null }])(
    'rejects malformed socket crafting systems: %j',
    async (craftingSystem) => {
      mockFetchResponse({
        ...socketPage,
        augment_slot_types: [
          { ...socketPage.augment_slot_types[0], crafting_system: craftingSystem },
        ],
      })
      await expect(fetchSocketTypes()).rejects.toMatchObject({
        message: expect.stringContaining('augment_slot_types[0].crafting_system'),
      })
    },
  )
  it('rejects a slot type without the kind that decides its name', async () => {
    const slotType = structuredClone(socketPage.augment_slot_types[0])
    Reflect.deleteProperty(slotType, 'kind')
    mockFetchResponse({ ...socketPage, augment_slot_types: [slotType] })
    await expect(fetchSocketTypes()).rejects.toMatchObject({
      message: expect.stringContaining('augment_slot_types[0].kind'),
    })
  })
  it('maps the captured augment-slot-types vocabulary in served order', async () => {
    mockFetchResponse(socketPage)
    await expect(fetchSocketTypes()).resolves.toEqual(
      socketPage.augment_slot_types.map(({ name, ...facts }) => ({ ...facts, label: name })),
    )
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
    expect(url.pathname).toBe('/v1/augment-slot-types')
    expect(url.searchParams.getAll('family')).toEqual(['standard', 'dino', 'lamordia', 'upgrade'])
  })
  it('maps the captured crafting-systems vocabulary in served order', async () => {
    mockFetchResponse(craftingPage)
    await expect(fetchCraftingSystemVocabulary()).resolves.toEqual(
      craftingPage.crafting_systems.map(({ slug, name, item_count }) => ({
        slug,
        name,
        item_count,
      })),
    )
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
    expect(url.pathname).toBe('/v1/crafting-systems')
    expect(url.searchParams.get('has_items')).toBe('true')
  })
  it('requests only raids and maps the captured quest vocabulary', async () => {
    mockFetchResponse(raidsResponse)
    await expect(fetchRaidQuests()).resolves.toEqual(
      raidsResponse.quests.map(({ slug, name }) => ({ slug, name })),
    )
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
    expect(url.pathname).toBe('/v1/quests')
    expect(url.searchParams.getAll('is_raid')).toEqual(['true'])
  })
  it('keeps effect and stat vocabulary rows in API order and sends the search query', async () => {
    mockFetchResponse(effectPage)
    await expect(fetchEffectVocabulary('acid')).resolves.toMatchObject({
      rows: effectPage.effects.map(({ matched_alias, ...row }) => ({
        ...row,
        matchedAlias: matched_alias,
      })),
      total: effectPage.total,
    })
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
    expect(url.pathname).toBe('/v1/effects')
    expect(url.searchParams.get('q')).toBe('acid')
    expect(url.searchParams.get('limit')).toBe('10000')
  })
  it.each([
    {
      path: '/v1/adventure-packs',
      rowsKey: 'adventure_packs',
      fetchVocabulary: fetchAdventurePackNames,
      rows: [
        { slug: slugFromPathSegment('test-1')!, name: 'Storm Pack', is_free_to_play: false },
        { slug: slugFromPathSegment('test-2')!, name: 'Free Pack', is_free_to_play: true },
      ],
      expected: ['Storm Pack', 'Free Pack'],
    },
    {
      path: '/v1/equipment-slots',
      rowsKey: 'equipment_slots',
      fetchVocabulary: fetchEquipmentSlotNames,
      rows: [
        {
          slug: slugFromPathSegment('test-1')!,
          name: 'Main Hand',
          sort_order: 0,
          category: 'Weapon',
        },
        {
          slug: slugFromPathSegment('test-2')!,
          name: 'Trinket',
          sort_order: 1,
          category: 'Jewelry',
        },
      ],
      expected: ['Main Hand', 'Trinket'],
    },
    {
      path: '/v1/quests',
      rowsKey: 'quests',
      fetchVocabulary: fetchRaidQuests,
      rows: [
        { slug: slugFromPathSegment('test-2')!, name: 'Unpacked raid', pack: null, is_raid: true },
        { slug: slugFromPathSegment('test-1')!, name: 'Quest', pack: 'Storm Pack', is_raid: false },
        { slug: slugFromPathSegment('test-3')!, name: 'Raid' },
      ],
      expected: [
        { slug: slugFromPathSegment('test-2')!, name: 'Unpacked raid' },
        { slug: slugFromPathSegment('test-1')!, name: 'Quest' },
        { slug: slugFromPathSegment('test-3')!, name: 'Raid' },
      ],
    },
  ])(
    'maps the $path envelope and requests the whole vocabulary',
    async ({ path, rowsKey, fetchVocabulary, rows, expected }) => {
      mockFetchResponse({ total: rows.length, limit: 10000, offset: 0, [rowsKey]: rows })
      await expect(fetchVocabulary()).resolves.toEqual(expected)
      const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
      expect(url.pathname).toBe(path)
      expect(url.searchParams.get('limit')).toBe('10000')
      expect(vi.mocked(fetch)).toHaveBeenCalledOnce()
    },
  )
  it.each([
    { rowsKey: 'adventure_packs', fetchVocabulary: fetchAdventurePackNames },
    { rowsKey: 'equipment_slots', fetchVocabulary: fetchEquipmentSlotNames },
    { rowsKey: 'effects', fetchVocabulary: fetchEffectVocabulary },
    { rowsKey: 'quests', fetchVocabulary: fetchRaidQuests },
  ])('returns no options for an empty $rowsKey page', async ({ rowsKey, fetchVocabulary }) => {
    mockFetchResponse({ total: 0, limit: 10000, offset: 0, [rowsKey]: [] })
    await expect(fetchVocabulary()).resolves.toEqual(
      rowsKey === 'effects' ? { rows: [], total: 0 } : [],
    )
  })
  it('keeps effects beyond the default 100-row page', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      ...effectPage.effects[0],
      slug: slugFromPathSegment(`test-${index + 1}`)!,
      name: `Effect ${index}`,
    }))
    mockFetchResponse({
      total: 101,
      limit: 10000,
      offset: 0,
      effects: rows,
    })
    await expect(fetchEffectVocabulary()).resolves.toMatchObject({
      rows: rows.map(({ matched_alias, ...row }) => ({ ...row, matchedAlias: matched_alias })),
      total: 101,
    })
  })
})
describe('schema 37 item fields', () => {
  it('maps all sets in API order', () => {
    expect(toItem(twoSetItem as ApiItemDetail)).toMatchObject({ sets: twoSetItem.sets })
  })
  it('rejects a detail missing its sets collection', () => {
    const { sets: omittedSets, ...incompleteItem } = twoSetItem
    expect(omittedSets).toHaveLength(2)
    expect(() => toItem(incompleteItem as unknown as ApiItemDetail)).toThrow(/sets/)
  })
  it('maps every captured vendor price line', () => {
    expect(toItem(pricedItem as ApiItemDetail).sourcesBeyondQuests).toContainEqual(
      expect.objectContaining({
        kind: 'vendor',
        lootLabel: pricedItem.sources.find(
          (source) => source.kind === 'vendor' && source.slug === pricedItem.vendors[0].slug,
        )!.loot_label,
        price: pricedItem.vendors[0].price.map(({ kind, slug, name, quantity }) => ({
          kind,
          slug,
          name,
          quantity,
        })),
      }),
    )
  })
})
