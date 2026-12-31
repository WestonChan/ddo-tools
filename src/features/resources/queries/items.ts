import {
  apiDetailPath,
  apiName,
  apiReferenceName,
  apiSlug,
  nullableApiName,
  type ServedAugmentSlotType,
  apiResponseDiagnosticPath,
  type Slug,
  assertApiResponseFields,
  fetchValidatedApiJson,
  effectListResponseError,
  effectDetailResponseError,
  toApiEffect,
  toApiEffectDetail,
  type ServedEffect,
  responseErrorMessage,
  isApiEffectDetail,
  isApiEffectVocabularyRow,
  type ApiAdventurePack,
  type ApiWeaponAbility,
  type ApiItemMaterial,
  type ApiAugmentSlotType,
  type ApiCraftingSystemRow,
  type ApiAugment,
  type ApiAugmentDetail,
  type ApiEffect,
  type ApiEffectBonusGroup,
  type ApiEffectDetail,
  type ApiEffectVocabularyRow,
  type ApiItemAdventurePack,
  type ApiItemChallengePack,
  type ApiItemSource,
  type ApiItemDetail,
  type ApiItemSet,
  type ApiItemEvent,
  type ApiItemVendor,
  type ApiItemRow,
  type ApiItemMatch,
  type ApiMatchedSlot,
  type ApiSlotOption,
  type ApiItemAugmentSocket,
  type ApiItemCraftingSlot,
  type ApiItemRandomEffect,
  type ApiQueryParameters,
  fetchApiPage,
  ApiError,
  API_RESPONSE_ERROR,
  type ApiEquipmentSlot,
  type ApiModifier,
  type ApiQuestSummary,
  type ApiEffectDamage,
} from '../../../lib/api'
import { fetchFilterOptionPage } from '../filters/filterOptionRequests'
import type { FilterOptionRequest } from '../filters/filterOptionSources'
import type { CostLine } from '../../../lib/costLine'
import { toNotes, type Note } from './notes'
import { detailBatchFetcher } from './fetchDetailBatch'
import { toCostLine } from './costLines'
import { toCraftingRecipeEntry, type Recipe } from './recipes'
import { toSocket, socketType, optionSetSlug, type Socket } from './sockets'
import { toEntityReference, type EntityReference } from './entityReferences'
import { toMatchEvidence, type MatchEvidence } from './matchEvidence'

import {
  toItemReason,
  toChoiceSlot,
  toEffectNames,
  type EffectNames,
  toItemSearchEvidence,
  type ChoiceSlot,
  type ItemReason,
  type ItemSearchEvidence,
} from './itemSearchEvidence'

export interface ItemSummary {
  matched: ItemMatch | null
  slug: Slug
  name: string
  equipmentSlot: string
  category: string
  minimumLevel: number | null
  pack: string | null
  isRaidLoot: boolean
  isRareLoot: boolean
  isLegacy: boolean
}

export interface ItemMatch extends MatchEvidence {
  effectNames: EffectNames[]
  reasons: ItemReason[]
  search: ItemSearchEvidence | null
  augmentSockets: MatchedSlot[]
  craftingSlots: MatchedSlot[]
  randomEffects: MatchedSlot[]
}

export interface MatchedSlot extends ChoiceSlot {
  first: ChoiceSlot['first'] & { matched: MatchEvidence }
}

export interface ItemAttributes {
  slug: Slug
  name: string
  equipmentSlot: string
  category: string
  type: string | null
  minimumLevel: number | null
  enhancementBonus: number | null
  material: string | null
  requiredRace: string | null
  description: string | null
  dropLocation: string | null
  sets: ApiItemSet[]
  canAcceptSentience: boolean
  isMinorArtifact: boolean
  wikiUrl: string | null
  isLegacy: boolean
}

export interface ItemWeaponStats {
  damage?: string | null
  critical: string | null
  baseDiceCount: number | null
  baseDiceSides: number | null
  baseDiceBonus: number | null
  damageMultiplier: number | null
  criticalThreatRange: number | null
  criticalMultiplier: number | null
  weaponType: string
  proficiency: string | null
  handedness: string | null
  attackAbilities: string[]
  damageAbilities: string[]
  damageReductionBypasses: string[]
}

export interface ItemArmorStats {
  adamantineBody?: number | null
  mithralBody?: number | null
  armorType: string
  armorBonus: number | null
  maximumDexterityBonus: number | null
  arcaneSpellFailurePercent: number | null
  armorCheckPenalty: number | null
  shieldBonus: number | null
  damageReduction: number | null
}

export interface SlotOption {
  matched: MatchEvidence | null
  name: string
  description: string | null
  minimumLevel: number | null
  effects: Effect[]
  grantedSockets: Socket[]
  sets: EntityReference[]
  recipes: Recipe[]
  noRecipeReason: string | null
}

export interface ItemSlot extends Socket {
  name: string | null
  notCraftingReason: string | null
  sortOrder: number
  optionSetSlug: Slug | null
  options: SlotOption[]
}

export interface AugmentSummary {
  matched: MatchEvidence | null
  slug: Slug
  name: string
  minimumLevel: number | null
  slots: string[]
  recipes: Recipe[]
  effects: Effect[]
  grantedSockets: Socket[]
  sets: EntityReference[]
  doesSuppressItemSets: boolean
  description: string | null
}

export interface EffectBonus {
  statName: string
  statSlug: Slug | null
  statCategory: string
  bonusType: string
  value: number
  amountSource: 'owner' | 'default' | 'constant'
  scale: number
  group: ApiEffectBonusGroup | null
}

export interface EffectDamage {
  trigger: string
  damageType: string
  diceNumber: number
  diceSides: number
  diceBonus: number
  amountFrom: number
  scale: number
}

export interface Effect {
  notes: Note[]
  slug: Slug
  name: string
  kind?: ApiEffect['kind']
  verboseName: string
  description: string | null
  bonusType: string | null
  value: number | null
  value2: number | null
  tier: { group: string; rank: number } | null
  bonuses: EffectBonus[]
  damage: EffectDamage[]
  sortOrder: number
}

export interface ResourceModifier {
  effectType: string
  displayName: string | null
  bonusType: string | null
  amounts: number[] | null
  value: string | null
  diceNumber: number[] | null
  diceSides: number[] | null
  diceBonus: number[] | null
  diceDamage: string | null
  damage: string | null
  isPercent: boolean
  cap: string | null
}

export interface AugmentDetail extends AugmentSummary {
  notes: Note[]
  effectDescription: string | null
  modifiers: ResourceModifier[]
}

export interface ItemClickie {
  name: string
  description: string | null
}

export interface LootQuest {
  slug: Slug
  name: string
  level: number | null
  epicLevel: number | null
  pack: string | null
  patron: string | null
  rewardLabel: string | null
  raidLabel: string | null
  isRaid: boolean
  isRareLoot: boolean
  isFreeToPlay: boolean
  chests: string[]
}

export interface RewardingQuestChain {
  lootLabel: string | null
  slug: Slug
  name: string
  isRareLoot: boolean
  wikiUrl: string | null
}

export interface RewardingSaga {
  lootLabel: string | null
  slug: Slug
  name: string
  tier: string | null
  isRareLoot: boolean
  wikiUrl: string | null
}

export type ItemSourceKind =
  'adventurePack' | 'craftingSystem' | 'challengePack' | 'vendor' | 'event' | 'starter'

export interface ItemSource {
  lootLabel: string | null
  kind: ItemSourceKind
  slug: Slug | null
  key: string
  name: string
  vendorLocation: string | null
  price: CostLine[]
  recipes: Recipe[]
  noRecipeReason: string | null
  chest: string | null
  characterLevel: number | null
  isRareLoot: boolean
  wikiUrl: string | null
}

export type RaidQuest = Pick<ApiQuestSummary, 'slug' | 'name'>

export interface Item extends ItemAttributes {
  notes: Note[]
  weaponStats: ItemWeaponStats | null
  armorStats: ItemArmorStats | null
  augmentSockets: ItemSlot[]
  craftingSlots: ItemSlot[]
  randomEffects: ItemSlot[]
  modifiers: ResourceModifier[]
  effects: Effect[]
  clickies: ItemClickie[]
  quests: LootQuest[]
  questChains: RewardingQuestChain[]
  sagas: RewardingSaga[]
  adventurePackDrops: ItemSource[]
  sourcesBeyondQuests: ItemSource[]
}

export function itemSlots(item: Item): ItemSlot[] {
  return [...item.augmentSockets, ...item.craftingSlots, ...item.randomEffects].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  )
}

export function itemSlotCollections(
  slots: ItemSlot[],
): Pick<Item, 'augmentSockets' | 'craftingSlots' | 'randomEffects'> {
  return {
    augmentSockets: slots.filter((slot) => slot.kind === 'augment_socket'),
    craftingSlots: slots.filter((slot) => slot.kind === 'crafting_slot'),
    randomEffects: slots.filter((slot) => slot.kind === 'random_effect'),
  }
}

function toMatchedSlot(slot: ApiMatchedSlot, prefix: string): MatchedSlot {
  const mapped = toChoiceSlot(slot, prefix)
  return {
    ...mapped,
    first: {
      ...mapped.first,
      matched: toMatchEvidence(slot.first.matched, '/v1/items', `${prefix}first.matched.`),
    },
  }
}

export function filterOnlyMatch(match: ItemMatch | null): ItemMatch | null {
  if (!match?.search) return match
  const reasons = match.reasons.filter((reason) => reason.filters.length)
  return reasons.length ? { ...match, search: null, reasons } : null
}

export function toItemMatch(match: ApiItemMatch | null, prefix = 'matched.'): ItemMatch | null {
  if (match === null) return null
  assertApiResponseFields(
    match,
    '/v1/items',
    {
      reasons: 'array',
      effect_names: 'array',
      search: 'nullable-object',
      augment_sockets: 'array',
      crafting_slots: 'array',
      random_effects: 'array',
    },
    prefix,
  )
  return {
    ...toMatchEvidence(match, '/v1/items', prefix),
    effectNames: toEffectNames(match.effect_names, prefix),
    reasons: match.reasons.map((reason, index) =>
      toItemReason(reason, `${prefix}reasons[${index}].`),
    ),
    search: match.search === null ? null : toItemSearchEvidence(match.search, prefix + 'search.'),
    augmentSockets: match.augment_sockets.map((slot, index) =>
      toMatchedSlot(slot, `${prefix}augment_sockets[${index}].`),
    ),
    craftingSlots: match.crafting_slots.map((slot, index) =>
      toMatchedSlot(slot, `${prefix}crafting_slots[${index}].`),
    ),
    randomEffects: match.random_effects.map((slot, index) =>
      toMatchedSlot(slot, `${prefix}random_effects[${index}].`),
    ),
  }
}

function toNoRecipeReason(
  reasons: ApiSlotOption['no_recipe_reasons'],
  path: string,
  field: string,
): string | null {
  if (reasons.length === 0) return null
  if (reasons.length > 1)
    throw new ApiError(API_RESPONSE_ERROR, 0, `Invalid response for ${path}: ${field}`)
  const [reason] = reasons
  assertApiResponseFields(reason, path, { no_recipe_reason: 'string' }, `${field}[0].`)
  return reason.no_recipe_reason
}

export function toSlotOption(option: ApiSlotOption, path: string, prefix: string): SlotOption {
  assertApiResponseFields(
    option,
    path,
    {
      name: 'string',
      description: 'nullable-string',
      min_level: 'nullable-number',
      effects: 'array',
      grants_sockets: 'array',
      sets: 'array',
      crafting: 'array',
      no_recipe_reasons: 'array',
    },
    prefix,
  )
  return {
    matched:
      option.matched == null ? null : toMatchEvidence(option.matched, path, `${prefix}matched.`),
    name: option.name,
    description: option.description,
    minimumLevel: option.min_level,
    effects: option.effects.map((effect, index) =>
      toEffect(effect, index, path, `${prefix}effects[${index}].`),
    ),
    grantedSockets: option.grants_sockets.map((grant, index) =>
      toSocket(grant, path, `${prefix}grants_sockets[${index}].`),
    ),
    sets: option.sets.map((set, index) => toEntityReference(set, path, `${prefix}sets[${index}].`)),
    recipes: option.crafting.map((recipe, index) =>
      toCraftingRecipeEntry(recipe, path, `${prefix}crafting[${index}].`),
    ),
    noRecipeReason: toNoRecipeReason(option.no_recipe_reasons, path, `${prefix}no_recipe_reasons`),
  }
}

function toItemSlot(
  slot: ApiItemAugmentSocket | ApiItemCraftingSlot | ApiItemRandomEffect,
  kind: Socket['kind'],
  path: string,
  prefix: string,
): ItemSlot {
  assertApiResponseFields(slot, path, { sort_order: 'number' }, prefix)
  let craftingSystem: EntityReference | null = null
  if (kind === 'crafting_slot') {
    assertApiResponseFields(
      slot,
      path,
      { crafting_system: 'nullable-object', name: 'nullable-string' },
      prefix,
    )
    if ('crafting_system' in slot && slot.crafting_system)
      craftingSystem = toEntityReference(slot.crafting_system, path, `${prefix}crafting_system.`)
  }
  if (kind !== 'augment_socket')
    assertApiResponseFields(
      slot,
      path,
      {
        options: 'array',
        not_crafting_reason: 'nullable-string',
      },
      prefix,
    )
  return {
    kind,
    craftingSystem,
    name: 'name' in slot ? slot.name : null,
    notCraftingReason: 'not_crafting_reason' in slot ? slot.not_crafting_reason : null,
    ...socketType(slot, path, prefix),
    sortOrder: slot.sort_order,
    optionSetSlug: 'options' in slot ? optionSetSlug(slot, path, prefix) : null,
    options:
      'options' in slot
        ? slot.options.map((option, index) =>
            toSlotOption(option, path, `${prefix}options[${index}].`),
          )
        : [],
  }
}

function firstPack(row: ApiItemRow, prefix: string): string | null {
  const path = '/v1/items'
  if (!('packs' in row)) {
    assertApiResponseFields(row, path, { pack: 'nullable-string' }, prefix)
    return row.pack
  }
  assertApiResponseFields(row, path, { packs: 'array' }, prefix)
  const names = row.packs.map((pack, index) =>
    apiReferenceName(pack, path, `${prefix}packs[${index}]`),
  )
  return names[0] ?? null
}

export function toItemSummary(apiItemRow: ApiItemRow, rowIndex = 0): ItemSummary {
  assertApiResponseFields(
    apiItemRow,
    '/v1/items',
    {
      slug: 'string',
      name: 'string',
      slot: 'string',
      category: 'string',
      minimum_level: 'nullable-number',
      is_raid: 'boolean',
      is_rare: 'boolean',
      is_legacy: 'boolean',
      matched: 'nullable-object',
    },
    `items[${rowIndex}].`,
  )
  return {
    matched: toItemMatch(apiItemRow.matched, `items[${rowIndex}].matched.`),
    slug: apiItemRow.slug,
    name: apiItemRow.name,
    equipmentSlot: apiItemRow.slot,
    category: apiItemRow.category,
    minimumLevel: apiItemRow.minimum_level,
    pack: firstPack(apiItemRow, `items[${rowIndex}].`),
    isRaidLoot: apiItemRow.is_raid,
    isRareLoot: apiItemRow.is_rare,
    isLegacy: apiItemRow.is_legacy,
  }
}

export async function fetchItemSummaries(
  parameters: ApiQueryParameters,
): Promise<{ items: ItemSummary[]; total: number }> {
  let items: ItemSummary[] = []
  let error: string | null = null
  const page = await fetchApiPage<ApiItemRow, 'items'>('/v1/items', 'items', parameters, {
    isValidPage: ({ rows }) => {
      error = responseErrorMessage(() => {
        items = rows.map(toItemSummary)
      })
      return error === null
    },
    get responseErrorMessage() {
      return error ?? 'Invalid item rows for /v1/items'
    },
  })
  return { items, total: page.total }
}

export async function fetchItemMatch(
  slug: Slug,
  parameters: ApiQueryParameters,
): Promise<ItemMatch | null> {
  const page = await fetchItemSummaries({
    ...parameters,
    slug: [slug],
    limit: 1,
  })
  return page.items[0]?.matched ?? null
}

export function toItem(
  apiItemDetail: ApiItemDetail,
  path = apiResponseDiagnosticPath('items', apiItemDetail?.slug),
  prefix = '',
): Item {
  assertApiResponseFields(
    apiItemDetail,
    path,
    {
      augment_sockets: 'array',
      crafting_slots: 'array',
      random_effects: 'array',
      modifiers: 'array',
      effects: 'array',
      clickies: 'array',
      quests: 'array',
      quest_chains: 'array',
      sagas: 'array',
      adventure_packs: 'array',
      crafting_systems: 'array',
      sources: 'array',
      challenge_packs: 'array',
      vendors: 'array',
      events: 'array',
      starter_rewards: 'array',
      slug: 'string',
      name: 'string',
      slot: 'string',
      category: 'string',
      item_type: 'nullable-string',
      minimum_level: 'nullable-number',
      enhancement_bonus: 'nullable-number',
      material: 'nullable-string',
      race_required: 'nullable-string',
      description: 'nullable-string',
      drop_location: 'nullable-string',
      accepts_sentience: 'boolean',
      is_minor_artifact: 'boolean',
      wiki_url: 'nullable-string',
      is_legacy: 'boolean',
      weapon: 'nullable-object',
      armor: 'nullable-object',
      sets: 'array',
    },
    prefix,
  )
  const sourcesBeyondQuests = toSourcesBeyondQuests(apiItemDetail, path, prefix)
  if (apiItemDetail.weapon)
    assertApiResponseFields(
      apiItemDetail.weapon,
      path,
      {
        dr_bypass: 'array',
        attack_abilities: 'array',
        damage_abilities: 'array',
      },
      prefix + 'weapon.',
    )
  return {
    slug: apiItemDetail.slug,
    name: apiItemDetail.name,
    equipmentSlot: apiItemDetail.slot,
    category: apiItemDetail.category,
    type: apiItemDetail.item_type,
    minimumLevel: apiItemDetail.minimum_level,
    enhancementBonus: apiItemDetail.enhancement_bonus,
    material: apiItemDetail.material,
    requiredRace: apiItemDetail.race_required,
    description: apiItemDetail.description,
    dropLocation: apiItemDetail.drop_location,
    sets: apiItemDetail.sets,
    canAcceptSentience: apiItemDetail.accepts_sentience,
    isMinorArtifact: apiItemDetail.is_minor_artifact,
    wikiUrl: apiItemDetail.wiki_url,
    isLegacy: apiItemDetail.is_legacy,
    weaponStats: apiItemDetail.weapon
      ? {
          damage: apiItemDetail.weapon.damage,
          critical: apiItemDetail.weapon.critical,
          baseDiceCount: apiItemDetail.weapon.base_dice_count,
          baseDiceSides: apiItemDetail.weapon.base_dice_sides,
          baseDiceBonus: apiItemDetail.weapon.base_dice_bonus,
          damageMultiplier: apiItemDetail.weapon.damage_multiplier,
          criticalThreatRange: apiItemDetail.weapon.critical_threat_range,
          criticalMultiplier: apiItemDetail.weapon.critical_multiplier,
          weaponType: apiItemDetail.weapon.weapon_type,
          proficiency: apiItemDetail.weapon.proficiency,
          handedness: apiItemDetail.weapon.handedness,
          attackAbilities: apiItemDetail.weapon.attack_abilities,
          damageAbilities: apiItemDetail.weapon.damage_abilities,
          damageReductionBypasses: apiItemDetail.weapon.dr_bypass,
        }
      : null,
    armorStats: apiItemDetail.armor
      ? {
          armorType: apiItemDetail.armor.armor_type,
          adamantineBody: apiItemDetail.armor.adamantine_body,
          mithralBody: apiItemDetail.armor.mithral_body,
          armorBonus: apiItemDetail.armor.armor_bonus,
          maximumDexterityBonus: apiItemDetail.armor.max_dex_bonus,
          arcaneSpellFailurePercent: apiItemDetail.armor.arcane_spell_failure,
          armorCheckPenalty: apiItemDetail.armor.armor_check_penalty,
          shieldBonus: apiItemDetail.armor.shield_bonus,
          damageReduction: apiItemDetail.armor.damage_reduction,
        }
      : null,
    augmentSockets: apiItemDetail.augment_sockets.map((slot, index) =>
      toItemSlot(slot, 'augment_socket', path, `${prefix}augment_sockets[${index}].`),
    ),
    craftingSlots: apiItemDetail.crafting_slots.map((slot, index) =>
      toItemSlot(slot, 'crafting_slot', path, `${prefix}crafting_slots[${index}].`),
    ),
    randomEffects: apiItemDetail.random_effects.map((slot, index) =>
      toItemSlot(slot, 'random_effect', path, `${prefix}random_effects[${index}].`),
    ),
    modifiers: apiItemDetail.modifiers.map(toResourceModifier),
    notes: toNotes(apiItemDetail, path, prefix),
    effects: apiItemDetail.effects.map((effect, index) =>
      toEffect(effect, index, path, `${prefix}effects[${index}].`),
    ),
    clickies: apiItemDetail.clickies.map((clickie, index) => {
      assertApiResponseFields(clickie, path, { name: 'string' }, `${prefix}clickies[${index}].`)
      return { name: clickie.name, description: clickie.description }
    }),
    quests: toLootQuests(apiItemDetail, path, prefix),
    questChains: apiItemDetail.quest_chains.map((c) => ({
      lootLabel: lootLabel(apiItemDetail, 'quest_chain', c),
      slug: c.slug,
      name: c.name,
      isRareLoot: c.is_rare,
      wikiUrl: c.wiki_url,
    })),
    sagas: apiItemDetail.sagas.map((s) => ({
      lootLabel: lootLabel(apiItemDetail, 'saga', s),
      slug: s.slug,
      name: s.name,
      tier: s.tier,
      isRareLoot: s.is_rare,
      wikiUrl: s.wiki_url,
    })),
    adventurePackDrops: apiItemDetail.adventure_packs.map((p, index) => ({
      ...namedSource('adventurePack', p, lootLabel(apiItemDetail, 'adventure_pack', p)),
      key: `adventurePack-${p.slug}-${index}`,
      chest: p.chest,
    })),
    sourcesBeyondQuests,
  }
}

function lootLabel(
  item: ApiItemDetail,
  kind: ApiItemSource['kind'],
  owner: Pick<ApiItemSource, 'slug'> & Partial<Pick<ApiItemSource, 'tier' | 'chest' | 'loot_type'>>,
): string | null {
  return (
    item.sources.find(
      (source) =>
        source.kind === kind &&
        source.slug === owner.slug &&
        (owner.tier === undefined || source.tier === owner.tier) &&
        (owner.chest === undefined || source.chest === owner.chest) &&
        (owner.loot_type === undefined || source.loot_type === owner.loot_type),
    )?.loot_label ?? null
  )
}

function namedSource(
  kind: ItemSourceKind,
  apiSource:
    ApiItemAdventurePack | ApiItemSource | ApiItemChallengePack | ApiItemVendor | ApiItemEvent,
  lootLabel: string | null,
): ItemSource {
  return {
    lootLabel,
    kind,
    slug: apiSource.slug,
    key: `${kind}-${apiSource.slug}`,
    name: apiSource.name,
    vendorLocation: null,
    price: [],
    recipes: [],
    noRecipeReason: null,
    chest: null,
    characterLevel: null,
    isRareLoot: apiSource.is_rare,
    wikiUrl: apiSource.wiki_url ?? null,
  }
}

function toSourcesBeyondQuests(
  apiItemDetail: ApiItemDetail,
  path: string,
  itemPrefix: string,
): ItemSource[] {
  return [
    ...apiItemDetail.sources.flatMap((source, index) => {
      const prefix = `${itemPrefix}sources[${index}].`
      assertApiResponseFields(
        source,
        path,
        { kind: 'string', loot_label: 'nullable-string' },
        prefix,
      )
      if (source.kind !== 'crafting_system') return []
      assertApiResponseFields(
        source,
        path,
        {
          slug: 'string',
          name: 'string',
          is_rare: 'boolean',
          wiki_url: 'nullable-string',
          recipes: 'array',
          no_recipe_reason: 'nullable-string',
        },
        prefix,
      )
      return [
        {
          ...namedSource('craftingSystem', source, source.loot_label),
          recipes: source.recipes!.map((recipe, recipeIndex) =>
            toCraftingRecipeEntry(recipe, path, `${prefix}recipes[${recipeIndex}].`),
          ),
          noRecipeReason: source.no_recipe_reason!,
        },
      ]
    }),
    ...apiItemDetail.challenge_packs.map((c) =>
      namedSource('challengePack', c, lootLabel(apiItemDetail, 'challenge', c)),
    ),
    ...apiItemDetail.vendors.map((vendor, vendorIndex) => ({
      ...namedSource('vendor', vendor, lootLabel(apiItemDetail, 'vendor', vendor)),
      vendorLocation: vendor.location,
      price: vendor.price.map((line, lineIndex) =>
        toCostLine(line, path, `${itemPrefix}vendors[${vendorIndex}].price[${lineIndex}].`),
      ),
    })),
    ...apiItemDetail.events.map((e) =>
      namedSource('event', e, lootLabel(apiItemDetail, 'event', e)),
    ),
    ...apiItemDetail.sources.flatMap((source, index) => {
      if (source.kind !== 'starter') return []
      assertApiResponseFields(
        source,
        path,
        {
          name: 'string',
          character_level: 'number',
          is_rare: 'boolean',
          wiki_url: 'nullable-string',
        },
        `${itemPrefix}sources[${index}].`,
      )
      return [
        {
          ...namedSource('starter', source, source.loot_label),
          key: `starter-${source.character_level}`,
          characterLevel: source.character_level,
        },
      ]
    }),
  ]
}

function toLootQuests(item: ApiItemDetail, path: string, prefix: string): LootQuest[] {
  const lootQuestsBySlug = new Map<Slug, LootQuest>()
  for (const [index, apiLootQuest] of item.quests.entries()) {
    const pack = nullableApiName(apiLootQuest.pack, path, `${prefix}quests[${index}].pack`)
    const patron = nullableApiName(
      apiLootQuest.patron ?? null,
      path,
      `${prefix}quests[${index}].patron`,
    )
    const lootQuest = lootQuestsBySlug.get(apiLootQuest.slug) ?? {
      slug: apiLootQuest.slug,
      name: apiLootQuest.name,
      level: apiLootQuest.level,
      epicLevel: apiLootQuest.epic_level,
      pack,
      patron,
      rewardLabel: null,
      raidLabel: null,
      isRaid: false,
      isRareLoot: false,
      isFreeToPlay: apiLootQuest.is_free_to_play,
      chests: [],
    }
    const label = lootLabel(item, 'quest', apiLootQuest)
    if (apiLootQuest.loot_type === 'raid') lootQuest.raidLabel ??= label
    else lootQuest.rewardLabel ??= label
    lootQuest.isRaid ||= apiLootQuest.is_raid
    lootQuest.isRareLoot ||= apiLootQuest.is_rare
    if (apiLootQuest.chest && !lootQuest.chests.includes(apiLootQuest.chest))
      lootQuest.chests.push(apiLootQuest.chest)
    lootQuestsBySlug.set(apiLootQuest.slug, lootQuest)
  }
  return [...lootQuestsBySlug.values()]
}

export function toAugmentSummary(
  apiAugment: ApiAugment,
  path = apiResponseDiagnosticPath('augments', apiAugment?.slug),
  prefix = '',
): AugmentSummary {
  assertApiResponseFields(
    apiAugment,
    path,
    {
      slug: 'string',
      name: 'string',
      min_level: 'nullable-number',
      crafting: 'array',
      slots: 'array',
      effects: 'array',
      grants_sockets: 'array',
      sets: 'array',
      suppress_set_bonus: 'boolean',
      description: 'nullable-string',
    },
    prefix,
  )
  return {
    matched:
      apiAugment.matched == null
        ? null
        : toMatchEvidence(apiAugment.matched, path, prefix + 'matched.'),
    slug: apiAugment.slug,
    name: apiAugment.name,
    minimumLevel: apiAugment.min_level,
    slots: apiAugment.slots.map((slot, index) => apiName(slot, path, `${prefix}slots[${index}]`)),
    description: apiAugment.description,
    sets: apiAugment.sets.map((set, index) =>
      toEntityReference(set, path, `${prefix}sets[${index}].`),
    ),
    doesSuppressItemSets: apiAugment.suppress_set_bonus,
    effects: apiAugment.effects.map((effect, index) =>
      toEffect(effect, index, path, `${prefix}effects[${index}].`),
    ),
    grantedSockets: apiAugment.grants_sockets.map((socket, index) =>
      toSocket(socket, path, `${prefix}grants_sockets[${index}].`),
    ),
    recipes: apiAugment.crafting.map((recipe, index) =>
      toCraftingRecipeEntry(recipe, path, `${prefix}crafting[${index}].`),
    ),
  }
}

function toResourceModifier(modifier: ApiModifier): ResourceModifier {
  return {
    effectType: modifier.effect_type,
    displayName: modifier.display_name,
    bonusType: modifier.bonus_type,
    amounts: modifier.amounts,
    value: modifier.value,
    diceNumber: modifier.dice_number,
    diceSides: modifier.dice_sides,
    diceBonus: modifier.dice_bonus,
    diceDamage: modifier.dice_damage,
    damage: modifier.damage,
    isPercent: modifier.percent,
    cap: modifier.cap,
  }
}

export function toAugmentDetail(apiAugment: ApiAugmentDetail): AugmentDetail {
  const path = apiResponseDiagnosticPath('augments', apiAugment?.slug)
  assertApiResponseFields(apiAugment, path, {
    modifiers: 'array',
  })
  return {
    ...toAugmentSummary(apiAugment),
    notes: toNotes(apiAugment, path),
    effectDescription: apiAugment.effect_description,
    modifiers: apiAugment.modifiers.map(toResourceModifier),
  }
}

export function toEffect(
  response: ServedEffect,
  sortOrder: number,
  path = '/v1/effects',
  prefix = '',
): Effect {
  const apiEffect = toApiEffect(response, path, prefix)
  return {
    notes: toNotes(apiEffect, path, prefix),
    slug: apiEffect.effect_slug,
    name: apiEffect.name,
    ...(apiEffect.kind ? { kind: apiEffect.kind } : {}),
    verboseName: apiEffect.verbose_name,
    description: apiEffect.description ?? null,
    bonusType: apiEffect.bonus_type ?? null,
    value: apiEffect.value ?? null,
    value2: apiEffect.value2 ?? null,
    tier: apiEffect.tier ?? null,
    bonuses: apiEffect.bonuses.map((bonus) => ({
      statName: bonus.stat,
      statSlug: bonus.stat_slug,
      statCategory: bonus.stat_category,
      bonusType: bonus.bonus_type,
      value: bonus.value,
      amountSource: bonus.amount_source,
      scale: bonus.scale,
      group: bonus.group ?? null,
    })),
    damage: apiEffect.damage.map(toEffectDamage),
    sortOrder,
  }
}

export function toEffectDamage(damage: ApiEffectDamage): EffectDamage {
  return {
    trigger: damage.trigger,
    damageType: damage.damage_type,
    diceNumber: damage.dice_number,
    diceSides: damage.dice_sides,
    diceBonus: damage.dice_bonus,
    amountFrom: damage.amount_from,
    scale: damage.scale,
  }
}

function ownerEffectsError(value: unknown, path: string, prefix = ''): string | null {
  return effectListResponseError(
    value !== null && typeof value === 'object' && 'effects' in value ? value.effects : undefined,
    path,
    prefix,
  )
}

function itemResponseError(value: unknown, path: string, prefix = ''): string | null {
  return (
    ownerEffectsError(value, path, prefix) ??
    responseErrorMessage(() => toItem(value as ApiItemDetail, path, prefix))
  )
}

function isApiItemDetail(value: unknown): value is ApiItemDetail {
  return itemResponseError(value, '/v1/items') === null
}

export const fetchItemBatch = detailBatchFetcher({
  path: '/v1/items',
  rowsKey: 'items',
  rowError: itemResponseError,
  toDetail: toItem,
})

export async function fetchItem(slug: Slug): Promise<Item> {
  const path = apiDetailPath('items', slug)
  const response = await fetchValidatedApiJson<ApiItemDetail>(
    path,
    undefined,
    isApiItemDetail,
    (invalidResponse) => itemResponseError(invalidResponse, path)!,
  )
  return toItem(response, path)
}

export const ADVENTURE_PACK_VOCABULARY_REQUEST = {
  path: '/v1/adventure-packs',
  parameters: {},
} as const satisfies FilterOptionRequest

export async function fetchAdventurePackNames(): Promise<string[]> {
  const page = await fetchFilterOptionPage<ApiAdventurePack, 'adventure_packs'>(
    ADVENTURE_PACK_VOCABULARY_REQUEST,
    'adventure_packs',
  )
  return page.rows.map((pack, index) => {
    assertApiResponseFields(
      pack,
      ADVENTURE_PACK_VOCABULARY_REQUEST.path,
      { name: 'string' },
      `adventure_packs[${index}].`,
    )
    return pack.name
  })
}

export const EQUIPMENT_SLOT_VOCABULARY_REQUEST = {
  path: '/v1/equipment-slots',
  parameters: {},
} as const satisfies FilterOptionRequest

export async function fetchEquipmentSlotNames(): Promise<string[]> {
  const page = await fetchFilterOptionPage<ApiEquipmentSlot, 'equipment_slots'>(
    EQUIPMENT_SLOT_VOCABULARY_REQUEST,
    'equipment_slots',
  )
  return page.rows.map((slot, index) => {
    assertApiResponseFields(
      slot,
      EQUIPMENT_SLOT_VOCABULARY_REQUEST.path,
      { name: 'string' },
      `equipment_slots[${index}].`,
    )
    return slot.name
  })
}

export const WEAPON_ABILITY_VOCABULARY_REQUEST = {
  path: '/v1/weapon-abilities',
  parameters: {},
} as const satisfies FilterOptionRequest

export async function fetchWeaponAbilities(): Promise<ApiWeaponAbility[]> {
  const page = await fetchFilterOptionPage<ApiWeaponAbility, 'weapon_abilities'>(
    WEAPON_ABILITY_VOCABULARY_REQUEST,
    'weapon_abilities',
  )
  return page.rows.map((row, index) => {
    assertApiResponseFields(
      row,
      WEAPON_ABILITY_VOCABULARY_REQUEST.path,
      {
        slug: 'string',
        name: 'string',
        sort_order: 'number',
        attack_item_count: 'number',
        damage_item_count: 'number',
      },
      `weapon_abilities[${index}].`,
    )
    return row
  })
}

export const ITEM_MATERIAL_VOCABULARY_REQUEST = {
  path: '/v1/item-materials',
  parameters: {},
} as const satisfies FilterOptionRequest

export async function fetchItemMaterials(): Promise<ApiItemMaterial[]> {
  const page = await fetchFilterOptionPage<ApiItemMaterial, 'item_materials'>(
    ITEM_MATERIAL_VOCABULARY_REQUEST,
    'item_materials',
  )
  return page.rows.map((row, index) => {
    assertApiResponseFields(
      row,
      ITEM_MATERIAL_VOCABULARY_REQUEST.path,
      { name: 'string', sort_order: 'number', item_count: 'number' },
      `item_materials[${index}].`,
    )
    return row
  })
}

export const SOCKET_TYPE_VOCABULARY_REQUEST = {
  path: '/v1/augment-slot-types',
  parameters: { family: ['standard', 'dino', 'lamordia', 'upgrade'] },
} as const satisfies FilterOptionRequest

export async function fetchSocketTypes(): Promise<ApiAugmentSlotType[]> {
  const page = await fetchFilterOptionPage<ServedAugmentSlotType, 'augment_slot_types'>(
    SOCKET_TYPE_VOCABULARY_REQUEST,
    'augment_slot_types',
  )
  return page.rows.map(toAugmentSlotType)
}

export function toAugmentSlotType(row: ServedAugmentSlotType, index: number): ApiAugmentSlotType {
  const path = SOCKET_TYPE_VOCABULARY_REQUEST.path
  const prefix = `augment_slot_types[${index}].`
  assertApiResponseFields(
    row,
    path,
    {
      kind: 'string',
      family: 'string',
      item_count: 'number',
      crafting_system: 'nullable-object',
    },
    prefix,
  )
  if (row.crafting_system !== null)
    toEntityReference(row.crafting_system, path, prefix + 'crafting_system.')
  if ('name' in row) {
    const { name, ...facts } = row
    toEntityReference(row, path, prefix)
    return { ...facts, label: name }
  }
  apiSlug(row.slug, path, prefix + 'slug')
  assertApiResponseFields(row, path, { label: 'string' }, prefix)
  return row
}

export const CRAFTING_SYSTEM_VOCABULARY_REQUEST = {
  path: '/v1/crafting-systems',
  parameters: { has_items: 'true' },
} as const satisfies FilterOptionRequest

export async function fetchCraftingSystemVocabulary(): Promise<ApiCraftingSystemRow[]> {
  const page = await fetchFilterOptionPage<ApiCraftingSystemRow, 'crafting_systems'>(
    CRAFTING_SYSTEM_VOCABULARY_REQUEST,
    'crafting_systems',
  )
  return page.rows.map((row, index) => {
    assertApiResponseFields(
      row,
      CRAFTING_SYSTEM_VOCABULARY_REQUEST.path,
      { slug: 'string', name: 'string', item_count: 'number' },
      `crafting_systems[${index}].`,
    )
    return { slug: row.slug, name: row.name, item_count: row.item_count }
  })
}

export interface EffectVocabularyRow extends Omit<ApiEffectVocabularyRow, 'matched_alias'> {
  matchedAlias: string | null
}

export const EFFECT_VOCABULARY_REQUEST = {
  path: '/v1/effects',
  parameters: {},
} as const satisfies FilterOptionRequest

export async function fetchEffectVocabulary(
  searchQuery = '',
): Promise<{ rows: EffectVocabularyRow[]; total: number }> {
  const page = await fetchFilterOptionPage<ApiEffectVocabularyRow, 'effects'>(
    EFFECT_VOCABULARY_REQUEST,
    'effects',
    { q: searchQuery },
    {
      isValidPage: (page) => page.rows.every(isApiEffectVocabularyRow),
      responseErrorMessage: `Invalid effect vocabulary rows for ${EFFECT_VOCABULARY_REQUEST.path}`,
    },
  )
  return {
    rows: page.rows.map(({ matched_alias, ...row }) => ({ ...row, matchedAlias: matched_alias })),
    total: page.total,
  }
}

const effectCarrierLimits = { items_limit: 0, augments_limit: 0, set_tiers_limit: 0 }

export const fetchEffectBatch = detailBatchFetcher({
  path: '/v1/effects',
  rowsKey: 'effects',
  parameters: effectCarrierLimits,
  rowError: effectDetailResponseError,
  toDetail: toApiEffectDetail,
})

export async function fetchEffectDetail(slug: Slug): Promise<ApiEffectDetail> {
  const path = apiDetailPath('effects', slug)
  const response = await fetchValidatedApiJson(
    path,
    effectCarrierLimits,
    isApiEffectDetail,
    (invalid) => effectDetailResponseError(invalid, path)!,
  )
  return toApiEffectDetail(response, path)
}

export async function fetchAugment(augmentSlug: Slug): Promise<AugmentDetail> {
  const path = apiDetailPath('augments', augmentSlug)
  const response = await fetchValidatedApiJson<ApiAugmentDetail>(
    path,
    undefined,
    (value): value is ApiAugmentDetail => ownerEffectsError(value, path) === null,
    (invalid) => ownerEffectsError(invalid, path)!,
  )
  return toAugmentDetail(response)
}

export const RAID_QUEST_VOCABULARY_REQUEST = {
  path: '/v1/quests',
  parameters: { is_raid: 'true' },
} as const satisfies FilterOptionRequest

export async function fetchRaidQuests(): Promise<RaidQuest[]> {
  const page = await fetchFilterOptionPage<RaidQuest, 'quests'>(
    RAID_QUEST_VOCABULARY_REQUEST,
    'quests',
  )
  return page.rows.map((quest, index) => {
    assertApiResponseFields(
      quest,
      RAID_QUEST_VOCABULARY_REQUEST.path,
      { slug: 'string', name: 'string' },
      `quests[${index}].`,
    )
    return { slug: quest.slug, name: quest.name }
  })
}
