export type Slug = string & { readonly __slug: unique symbol }

export type ApiQueryParameters = Record<
  string,
  string | number | boolean | readonly string[] | undefined
>

export type ApiPage<T, K extends string> = {
  total: number
  limit: number
  offset: number
} & Record<K, T[]>

export type ApiItemRow = (
  { pack: string | null } | { packs: ApiEntityReference[]; pack?: never }
) & {
  matched: ApiItemMatch | null
  slug: Slug
  name: string
  slot: string
  category: string
  item_type: string | null
  minimum_level: number | null
  enhancement_bonus: number | null
  icon: string | null
  is_raid: boolean
  is_rare: boolean
  is_legacy: boolean
  sets: ApiName[]
}

export type ApiName = string | ApiEntityReference

export interface ApiEntityReference {
  slug: Slug
  name: string
}

export interface ApiMatchEvidence {
  effects: number[]
  sets: ApiEntityReference[]
  set_tiers: { set_slug: Slug; tier: number; effects: number[] }[]
}

export type ApiSearchChoice = { name: string } & (
  { kind: 'augment'; slug: Slug } | { kind: 'option'; option_set_slug: Slug; position: number }
)

export type ApiEffectNames = { position: number; matching_names: string[] } & (
  { kind: 'effect' } | { kind: 'set_tier'; set_slug: Slug; tier: number }
)

interface ApiChoiceSlot {
  sort_order: number
  count: number
  first: ApiSearchChoice & { matching_names: string[] }
}

export interface ApiSearchSlot extends ApiChoiceSlot {
  words: string[]
}

export interface ApiMatchedSlot extends ApiChoiceSlot {
  first: ApiChoiceSlot['first'] & { matched: ApiMatchEvidence }
}

export interface ApiItemReason {
  matching_names: string[]
  source:
    | { kind: 'field'; path: string }
    | { kind: 'effect'; position: number }
    | { kind: 'set'; slug: Slug }
    | {
        kind: 'choice'
        slot: 'augment_socket' | 'crafting_slot' | 'random_effect'
        sort_order: number
        choice: ApiSearchChoice
      }
  text: string
  words: string[]
  filters: { filter: 'bonus' | 'set'; value: string }[]
}

export interface ApiItemSearchEvidence extends ApiMatchEvidence {
  effect_names: ApiEffectNames[]
  words: string[]
  fields: string[]
  augment_sockets: ApiSearchSlot[]
  crafting_slots: ApiSearchSlot[]
  random_effects: ApiSearchSlot[]
}

export interface ApiItemMatch extends ApiMatchEvidence {
  effect_names: ApiEffectNames[]
  reasons: ApiItemReason[]
  search: ApiItemSearchEvidence | null
  augment_sockets: ApiMatchedSlot[]
  crafting_slots: ApiMatchedSlot[]
  random_effects: ApiMatchedSlot[]
}

export interface ApiEffectBonusGroup {
  slug: Slug
  name: string
}

export interface ApiEffectBonus {
  stat: string
  stat_category: string
  bonus_type: string
  value: number
  amount_source: 'owner' | 'default' | 'constant'
  scale: number
  group?: ApiEffectBonusGroup | null
}

export interface ApiEffectDamage {
  trigger: string
  damage_type: string
  dice_number: number
  dice_sides: number
  dice_bonus: number
  amount_from: number
  scale: number
}

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

export interface ApiNote {
  kind: 'game_bug' | 'unverified'
  field: string | null
  qualifier: string | null
  text: string
  intended: JsonValue
  assumed: JsonValue
  in_game: boolean
  recorded: string
}

export interface ApiEffect {
  notes: ApiNote[]
  effect_slug: Slug
  name: string
  kind?: 'effect' | 'stat' | 'group'
  tier?: { group: string; rank: number } | null
  verbose_name: string
  description?: string | null
  value?: number | null
  value2?: number | null
  bonus_type?: string | null
  bonuses: ApiEffectBonus[]
  damage: ApiEffectDamage[]
}

type ServedEffectBonus = Omit<ApiEffectBonus, 'stat'> & { stat: ApiName }

export interface ServedEffect extends Omit<ApiEffect, 'effect_slug' | 'bonuses'> {
  effect?: ApiEntityReference
  effect_slug?: Slug
  bonuses: ServedEffectBonus[]
}

export interface ApiModifier {
  effect_type: string
  display_name: string | null
  bonus_type: string | null
  amounts: number[] | null
  value: string | null
  dice_number: number[] | null
  dice_sides: number[] | null
  dice_bonus: number[] | null
  dice_damage: string | null
  damage: string | null
  percent: boolean
  cap: string | null
}

export interface ApiSlotOption {
  matched?: ApiMatchEvidence | null
  name: string
  description: string | null
  min_level: number | null
  effects: ServedEffect[]
  grants_sockets: ApiSocket[]
  sets: ApiEntityReference[]
  crafting: ApiOptionCraftingRecipe[]
  no_recipe_reasons: Array<{ item: ApiEntityReference; no_recipe_reason: string }>
}

export interface ApiOptionRow extends ApiSlotOption {
  option_set: ApiEntityReference
  slot: ApiName
  position: number
  matched: ApiMatchEvidence | null
}

interface ApiSlotLabel {
  label: string
  slot_type_slug: Slug
}

type ServedSlotLabel<Reference> =
  ApiSlotLabel | (Reference & { label?: never; slot_type_slug?: never })

export type ApiSocket = ServedSlotLabel<ApiEntityReference> & {
  kind: 'augment_socket' | 'crafting_slot' | 'random_effect'
  crafting_system: ApiEntityReference | null
  family: string
  variant: string
  qualifier: string | null
}

export type ApiItemAugmentSocket = ServedSlotLabel<{ slot_type: ApiEntityReference }> & {
  sort_order: number
}

export type ApiItemRandomEffect = ApiItemAugmentSocket &
  (
    | { option_set_slug: Slug | null }
    | { option_set: ApiEntityReference | null; option_set_slug?: never }
  ) & {
    not_crafting_reason: string | null
    options: ApiSlotOption[]
  }

export type ApiItemCraftingSlot = ApiItemRandomEffect & {
  name: string | null
  crafting_system: ApiEntityReference | null
}

export type ApiItemClickie = (
  { clickie_slug: Slug | null; spell_slug: Slug | null } | { kind: string; slug: Slug }
) & {
  name: string
  description: string | null
  icon: string | null
}

export interface ApiLootQuest {
  slug: Slug
  name: string
  level: number | null
  epic_level: number | null
  is_raid: boolean
  pack: ApiName | null
  patron?: ApiName | null
  loot_type: string | null
  is_rare: boolean
  is_free_to_play: boolean
  difficulties: string[]
  chest: string | null
}

export interface ApiItemQuestChain {
  slug: Slug
  name: string
  is_rare: boolean
  wiki_url: string | null
}

export interface ApiItemSaga {
  slug: Slug
  name: string
  tier: string | null
  is_rare: boolean
  wiki_url: string | null
}

export interface ApiItemAdventurePack {
  slug: Slug
  name: string
  loot_type: string | null
  chest: string | null
  is_rare: boolean
  wiki_url?: string | null
}

export interface ApiItemCraftingSystem {
  slug: Slug
  name: string
  is_rare: boolean
  wiki_url: string | null
}

export interface ApiItemChallengePack {
  slug: Slug
  name: string
  is_rare: boolean
  wiki_url: string | null
}

export interface ApiItemVendor {
  slug: Slug
  name: string
  location: string | null
  price: ApiCostLine[]
  is_rare: boolean
  wiki_url: string | null
}

export interface ApiItemEvent {
  slug: Slug
  name: string
  is_rare: boolean
  wiki_url: string | null
}

export interface ApiItemStarterReward {
  character_level: number
}

export type ApiItemSourceKind =
  | 'quest'
  | 'quest_chain'
  | 'saga'
  | 'adventure_pack'
  | 'challenge'
  | 'crafting_system'
  | 'vendor'
  | 'event'
  | 'starter'

export interface ApiItemSource {
  kind: ApiItemSourceKind
  loot_label: string | null
  slug: Slug | null
  name: string
  loot_type: string | null
  chest: string | null
  is_rare: boolean
  tier: string | null
  character_level: number | null
  price: ApiCostLine[]
  wiki_url: string | null
  recipes?: ApiCraftingRecipeEntry[]
  no_recipe_reason?: string | null
}

export interface ApiWeaponStats {
  weapon_type: string
  proficiency: string | null
  handedness: string | null
  damage: string | null
  critical: string | null
  base_dice_count: number | null
  base_dice_sides: number | null
  base_dice_bonus: number | null
  damage_multiplier: number | null
  critical_threat_range: number | null
  critical_multiplier: number | null
  attack_abilities: string[]
  damage_abilities: string[]
  dr_bypass: string[]
}

export interface ApiArmorStats {
  armor_type: string
  armor_bonus: number | null
  max_dex_bonus: number | null
  arcane_spell_failure: number | null
  armor_check_penalty: number | null
  shield_bonus: number | null
  damage_reduction: number | null
  mithral_body: number | null
  adamantine_body: number | null
}

export interface ApiItemSet {
  slug: Slug
  name: string
  icon: string | null
}

export interface ApiItemDetail {
  notes: ApiNote[]
  slug: Slug
  name: string
  slot: string
  category: string
  item_type: string | null
  minimum_level: number | null
  enhancement_bonus: number | null
  material: string | null
  race_required: string | null
  icon: string | null
  description: string | null
  drop_location: string | null
  accepts_sentience: boolean
  is_minor_artifact: boolean
  wiki_url: string | null
  is_legacy: boolean
  weapon: ApiWeaponStats | null
  armor: ApiArmorStats | null
  effects: ServedEffect[]
  modifiers: ApiModifier[]
  augment_sockets: ApiItemAugmentSocket[]
  crafting_slots: ApiItemCraftingSlot[]
  random_effects: ApiItemRandomEffect[]
  clickies: ApiItemClickie[]
  sets: ApiItemSet[]
  quests: ApiLootQuest[]
  quest_chains: ApiItemQuestChain[]
  sagas: ApiItemSaga[]
  adventure_packs: ApiItemAdventurePack[]
  crafting_systems: ApiItemCraftingSystem[]
  challenge_packs: ApiItemChallengePack[]
  vendors: ApiItemVendor[]
  events: ApiItemEvent[]
  starter_rewards: ApiItemStarterReward[]
  sources: ApiItemSource[]
}

export interface ApiAugment {
  matched?: ApiMatchEvidence | null
  slug: Slug
  name: string
  family: string
  description: string | null
  min_level: number | null
  icon: string | null
  slots: ApiName[]
  effects: ServedEffect[]
  grants_sockets: ApiSocket[]
  sets: ApiEntityReference[]
  suppress_set_bonus: boolean
  crafting: ApiCraftingRecipeEntry[]
}

export interface ApiAugmentDetail extends ApiAugment {
  sources: ApiItemSource[]
  notes: ApiNote[]
  quests: ApiLootQuest[]
  modifiers: ApiModifier[]
  effect_description: string | null
}

export type ApiCraftingTier = 'heroic' | 'epic' | 'legendary' | 'any'

export const API_COST_LINE_KINDS = [
  'ingredient',
  'item',
  'item_list',
  'item_rule',
  'vendor_currency',
] as const

export type ApiCostLineKind = (typeof API_COST_LINE_KINDS)[number]

export interface ApiCostLine {
  kind: ApiCostLineKind
  name: string
  slug: Slug
  quantity: number
}

export interface ApiCraftingCost extends ApiCostLine {
  tier: string
}

export interface ApiCraftingRecipeEntry {
  system: ApiName
  tier: ApiCraftingTier
  option: string
  recipe_group?: string | null
  consumed_outputs?: number | null
  cost: ApiCraftingCost[]
}

export interface ApiOptionCraftingRecipe extends ApiCraftingRecipeEntry {
  upgrades_items: ApiEntityReference[]
}

export interface ApiAdventurePack {
  slug: Slug
  name: string
  is_free_to_play: boolean
  update: string | null
  released: string | null
}

export interface ApiSourceItem {
  slug: Slug
  name: string
  slot: string
  minimum_level?: number | null
  is_rare?: boolean
  chest?: string | null
  price?: ApiCostLine[]
  tier?: string | null
  pack?: ApiName | null
}

export interface ApiSourceQuest {
  slug: Slug
  name: string
  level: number | null
}

export interface ApiAdventurePackDetail {
  slug: Slug
  name: string
  is_free_to_play: boolean
  update: string | null
  released: string | null
  items: ApiSourceItem[]
}

export interface ApiQuestSeriesDetail {
  slug: Slug
  name: string
  pack?: ApiName | null
  quests: ApiSourceQuest[]
  rewards: ApiSourceItem[]
}

export interface ApiItemListDefinition {
  slug: Slug
  name: string
  items: Array<{ slug: Slug; name: string }>
}

export interface ApiItemRuleDefinition {
  slug: Slug
  name: string
  requirement: string | null
  alternatives: Array<{ conditions: Array<{ fact: string; values: string[] }> }>
  item_count: number
}

export interface ApiCraftingSystemDetail {
  slug: Slug
  name: string
  pack?: ApiName | null
  npc: string | null
  ingredient_count: number
  item_lists: ApiItemListDefinition[]
  item_rules: ApiItemRuleDefinition[]
  recipes: ApiCraftingSystemRecipe[]
}

export interface ApiCraftingSystemRecipe {
  option: string
  tier: ApiCraftingTier
  recipe_group?: string | null
  consumed_outputs?: number | null
  items: ApiEntityReference[]
  augments: Array<ApiEntityReference & { min_level: number | null }>
  set_options: Array<{ set: ApiEntityReference; name: string }>
  upgrades_items: ApiEntityReference[]
  grants_sockets: ApiSocket[]
  yields_ingredient?: ApiName | null
  yields_ingredient_slug?: Slug | null
  cost: ApiCraftingCost[]
  grants_slot?: ApiName | null
  slot?: ApiName | null
  note?: string | null
  unlocks: unknown[]
}

export interface ApiVendorDetail {
  slug: Slug
  name: string
  pack?: ApiName | null
  location: string | null
  item_lists: ApiItemListDefinition[]
  item_rules: ApiItemRuleDefinition[]
  items: ApiSourceItem[]
}

export interface ApiEventDetail {
  slug: Slug
  name: string
  items: ApiSourceItem[]
}

export interface ApiEquipmentSlot {
  slug: Slug
  name: string
  sort_order: number
  category: string
}

export interface ApiWeaponAbility {
  slug: Slug
  name: string
  sort_order: number
  attack_item_count: number
  damage_item_count: number
}

export interface ApiItemMaterial {
  name: string
  sort_order: number
  item_count: number
}

export interface ApiAugmentSlotType {
  kind: ApiSocket['kind']
  crafting_system: ApiEntityReference | null
  slug: Slug
  label: string
  family: string
  item_count: number
}

export type ServedAugmentSlotType =
  ApiAugmentSlotType | (Omit<ApiAugmentSlotType, 'label'> & { name: string })

export interface ApiCraftingSystemRow {
  slug: Slug
  name: string
  item_count: number
}

export interface ServedCraftingSystemRow extends ApiCraftingSystemRow {
  pack?: ApiName | null
}

export interface ApiEffectVocabularyRow {
  matched_alias: string | null
  slug: Slug
  name: string
  kind: 'stat' | 'effect' | 'group'
  item_count: number
  augment_count: number
  set_count: number
  bonus_types: Array<{ name: string; item_count: number }>
}

export interface ApiEffectCarrier extends ApiEffectCarrierLine {
  slug: Slug
  name: string
  lines?: ApiEffectCarrierLine[]
}

export interface ApiEffectCarrierLine {
  bonuses?: ApiEffectBonus[] | null
  line: ApiEffect
  amount_source?: string | null
  bonus_type?: string | null
  effect?: string | null
  effect_slug?: Slug | null
  scale?: number | null
  value?: number | null
  value2?: number | null
}

export interface ApiEffectDetail {
  notes: ApiNote[]
  slug: Slug
  name: string
  kind: 'effect' | 'stat' | 'group'
  category?: string | null
  verbose_name_template: string | null
  description_template?: string | null
  wiki_url?: string | null
  default_value?: number | null
  default_value2?: number | null
  tier?: {
    group: string
    rank: number
    steps: Array<{ slug: Slug; name: string; rank: number }>
  } | null
  bonuses: Array<{
    target: string
    target_kind: 'stat' | 'group'
    amount_from: number
    bonus_type?: string | null
    constant?: number | null
    scale: number
    rounding: string
  }>
  damage: ApiEffectDamage[]
  items: ApiPage<ApiEffectCarrier, 'items'>
  augments: ApiPage<ApiEffectCarrier, 'augments'>
  set_tiers: ApiPage<
    Omit<ApiEffectCarrier, 'slug'> & {
      set_slug: Slug
      set_name: string
      equipped_count: number
    },
    'set_tiers'
  >
}

export interface ServedCarrierLine extends Omit<
  ApiEffectCarrierLine,
  'effect' | 'line' | 'bonuses'
> {
  line: ServedEffect
  bonuses?: ServedEffectBonus[] | null
  effect?: ApiName | null
}

export interface ServedCarrier extends ServedCarrierLine {
  name: string
  lines?: ServedCarrierLine[]
}

export interface ServedEffectDetail extends Omit<
  ApiEffectDetail,
  'bonuses' | 'items' | 'augments' | 'set_tiers'
> {
  bonuses: Array<Omit<ApiEffectDetail['bonuses'][number], 'target'> & { target: ApiName }>
  items: ApiPage<ServedCarrier & { slug: Slug }, 'items'>
  augments: ApiPage<ServedCarrier & { slug: Slug }, 'augments'>
  set_tiers: ApiPage<
    ServedCarrier & {
      set?: ApiEntityReference
      set_slug?: Slug
      set_name?: string
      equipped_count: number
    },
    'set_tiers'
  >
}

export interface ApiQuestSummary {
  slug: Slug
  name: string
  pack: ApiName | null
  is_raid: boolean
}

export interface ApiSetModifier {
  effect_type: string
  extra_types?: string[] | null
  display_name: string | null
  bonus: string | null
  bonus_type: string | null
  amounts: number[]
  targets: string[] | null
  value: number | null
}

export interface ApiSetRow {
  slug: Slug
  name: string
  icon: string | null
  is_filigree_set: boolean
  item_count: number
  augment_count: number
  tier_count: number
}

export interface ApiSetDetail {
  notes: ApiNote[]
  slug: Slug
  name: string
  icon: string | null
  tiers: Array<{
    equipped_count: number
    effects: ServedEffect[]
    modifiers: ApiSetModifier[]
  }>
  items: Array<{
    slug: Slug
    name: string
    slot: string
    minimum_level: number | null
  }>
  augments: Array<ApiEntityReference & { min_level: number | null }>
}

export interface ApiQuestDetail {
  slug: Slug
  name: string
  pack: ApiName | null
  patron?: ApiName | null
  level: number | null
  epic_level: number | null
  is_raid: boolean
  items: Array<{
    slug: Slug
    name: string
    slot: string
    minimum_level: number | null
    loot_type: string
    is_rare: boolean
    chest: string | null
  }>
}

export interface ApiOptionalBuff {
  slug: Slug
  name: string
  description: string
  icon: string | null
  modifiers: ApiModifier[]
}
