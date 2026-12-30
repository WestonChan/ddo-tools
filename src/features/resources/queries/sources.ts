import {
  apiDetailPath,
  nullableApiName,
  apiResponseDiagnosticPath,
  type Slug,
  assertApiResponseFields,
  fetchApiJson,
  fetchValidatedApiJson,
  responseErrorMessage,
  type ApiSourceItem,
  type ApiSourceQuest,
  type ApiAdventurePackDetail,
  type ApiQuestSeriesDetail,
  type ApiCraftingSystemDetail,
  type ApiVendorDetail,
  type ApiEventDetail,
  type ApiItemListDefinition,
  type ApiItemRuleDefinition,
} from '../../../lib/api'
import type { CostLine } from '../../../lib/costLine'
import { toEntityReference, type EntityReference } from './entityReferences'
import { toCostLine } from './costLines'
import { toCraftingSystemRecipe, type Recipe } from './recipes'

export interface SourceItem {
  slug: Slug
  name: string
  slot: string
  minimumLevel: number | null
  isRareLoot: boolean
  chest: string | null
  price: CostLine[]
  tier: string | null
  pack: string | null
}

export interface SourceQuest {
  slug: Slug
  name: string
  level: number | null
}

export interface ItemListDefinition {
  slug: Slug
  name: string
  items: EntityReference[]
}

export interface ItemRuleDefinition {
  slug: Slug
  name: string
  requirement: string | null
  alternatives: Array<{ conditions: Array<{ fact: string; values: string[] }> }>
  itemCount: number
}

export type SourceDetailKind =
  'adventurePack' | 'questChain' | 'saga' | 'craftingSystem' | 'vendor' | 'event'

export interface SourceDetail {
  kind: SourceDetailKind
  slug: Slug
  name: string
  pack: string | null
  isFreeToPlay: boolean | null
  npc: string | null
  location: string | null
  ingredientCount: number | null
  items: SourceItem[]
  quests: SourceQuest[]
  recipes: Recipe[]
  itemLists: ItemListDefinition[]
  itemRules: ItemRuleDefinition[]
}

function sourceDetail(kind: SourceDetailKind, slug: Slug, name: string): SourceDetail {
  return {
    kind,
    slug,
    name,
    pack: null,
    isFreeToPlay: null,
    npc: null,
    location: null,
    ingredientCount: null,
    items: [],
    quests: [],
    recipes: [],
    itemLists: [],
    itemRules: [],
  }
}

function sourceItems(items: ApiSourceItem[], path: string, collection = 'items'): SourceItem[] {
  return items.map((item, itemIndex) => ({
    slug: item.slug,
    name: item.name,
    slot: item.slot,
    minimumLevel: item.minimum_level ?? null,
    isRareLoot: item.is_rare ?? false,
    chest: item.chest ?? null,
    price: (item.price ?? []).map((line, lineIndex) =>
      toCostLine(line, path, `${collection}[${itemIndex}].price[${lineIndex}].`),
    ),
    tier: item.tier ?? null,
    pack: nullableApiName(item.pack ?? null, path, `${collection}[${itemIndex}].pack`),
  }))
}

function sourceQuests(quests: ApiSourceQuest[]): SourceQuest[] {
  return quests.map(({ slug, name, level }) => ({ slug, name, level }))
}

function sourceItemDefinitions(
  response: { item_lists: ApiItemListDefinition[]; item_rules: ApiItemRuleDefinition[] },
  path: string,
): Pick<SourceDetail, 'itemLists' | 'itemRules'> {
  assertApiResponseFields(response, path, { item_lists: 'array', item_rules: 'array' })
  return {
    itemLists: response.item_lists.map((list, listIndex) => {
      const prefix = `item_lists[${listIndex}].`
      assertApiResponseFields(
        list,
        path,
        { slug: 'string', name: 'string', items: 'array' },
        prefix,
      )
      return {
        slug: list.slug,
        name: list.name,
        items: list.items.map((item, itemIndex) =>
          toEntityReference(item, path, `${prefix}items[${itemIndex}].`),
        ),
      }
    }),
    itemRules: response.item_rules.map((rule, ruleIndex) => {
      const prefix = `item_rules[${ruleIndex}].`
      assertApiResponseFields(
        rule,
        path,
        {
          slug: 'string',
          name: 'string',
          requirement: 'nullable-string',
          alternatives: 'array',
          item_count: 'number',
        },
        prefix,
      )
      return {
        slug: rule.slug,
        name: rule.name,
        requirement: rule.requirement,
        itemCount: rule.item_count,
        alternatives: rule.alternatives.map((alternative, alternativeIndex) => {
          const alternativePrefix = `${prefix}alternatives[${alternativeIndex}].`
          assertApiResponseFields(alternative, path, { conditions: 'array' }, alternativePrefix)
          return {
            conditions: alternative.conditions.map((condition, conditionIndex) => {
              assertApiResponseFields(
                condition,
                path,
                { fact: 'string', values: 'array' },
                `${alternativePrefix}conditions[${conditionIndex}].`,
              )
              return { fact: condition.fact, values: condition.values }
            }),
          }
        }),
      }
    }),
  }
}

export function toAdventurePack(
  response: ApiAdventurePackDetail,
  path = apiResponseDiagnosticPath('adventure-packs', response?.slug),
): SourceDetail {
  assertApiResponseFields(response, path, { slug: 'string', name: 'string', items: 'array' })
  return {
    ...sourceDetail('adventurePack', response.slug, response.name),
    isFreeToPlay: response.is_free_to_play,
    items: sourceItems(response.items, path),
  }
}

export function toQuestChain(
  response: ApiQuestSeriesDetail,
  path = apiResponseDiagnosticPath('quest-chains', response?.slug),
): SourceDetail {
  assertApiResponseFields(response, path, {
    slug: 'string',
    name: 'string',
    quests: 'array',
    rewards: 'array',
  })
  return {
    ...sourceDetail('questChain', response.slug, response.name),
    pack: nullableApiName(response.pack ?? null, path, 'pack'),
    quests: sourceQuests(response.quests),
    items: sourceItems(response.rewards, path, 'rewards'),
  }
}

export function toSaga(
  response: ApiQuestSeriesDetail,
  path = apiResponseDiagnosticPath('sagas', response?.slug),
): SourceDetail {
  assertApiResponseFields(response, path, {
    slug: 'string',
    name: 'string',
    quests: 'array',
    rewards: 'array',
  })
  return {
    ...sourceDetail('saga', response.slug, response.name),
    pack: nullableApiName(response.pack ?? null, path, 'pack'),
    quests: sourceQuests(response.quests),
    items: sourceItems(response.rewards, path, 'rewards'),
  }
}

export function toCraftingSystem(
  response: ApiCraftingSystemDetail,
  path = apiResponseDiagnosticPath('crafting-systems', response?.slug),
): SourceDetail {
  assertApiResponseFields(response, path, { slug: 'string', name: 'string', recipes: 'array' })
  return {
    ...sourceDetail('craftingSystem', response.slug, response.name),
    ...sourceItemDefinitions(response, path),
    pack: nullableApiName(response.pack ?? null, path, 'pack'),
    npc: response.npc,
    ingredientCount: response.ingredient_count,
    recipes: response.recipes.map((recipe, index) =>
      toCraftingSystemRecipe(recipe, path, `recipes[${index}].`),
    ),
  }
}

export function toVendor(
  response: ApiVendorDetail,
  path = apiResponseDiagnosticPath('vendors', response?.slug),
): SourceDetail {
  assertApiResponseFields(response, path, { slug: 'string', name: 'string', items: 'array' })
  return {
    ...sourceDetail('vendor', response.slug, response.name),
    ...sourceItemDefinitions(response, path),
    pack: nullableApiName(response.pack ?? null, path, 'pack'),
    location: response.location,
    items: sourceItems(response.items, path),
  }
}

export function toEvent(
  response: ApiEventDetail,
  path = apiResponseDiagnosticPath('events', response?.slug),
): SourceDetail {
  assertApiResponseFields(response, path, { slug: 'string', name: 'string', items: 'array' })
  return {
    ...sourceDetail('event', response.slug, response.name),
    items: sourceItems(response.items, path),
  }
}

export async function fetchAdventurePack(slug: Slug): Promise<SourceDetail> {
  const path = apiDetailPath('adventure-packs', slug)
  return toAdventurePack(await fetchApiJson<ApiAdventurePackDetail>(path), path)
}

export async function fetchQuestChain(slug: Slug): Promise<SourceDetail> {
  const path = apiDetailPath('quest-chains', slug)
  return toQuestChain(await fetchApiJson<ApiQuestSeriesDetail>(path), path)
}

export async function fetchSaga(slug: Slug): Promise<SourceDetail> {
  const path = apiDetailPath('sagas', slug)
  return toSaga(await fetchApiJson<ApiQuestSeriesDetail>(path), path)
}

export async function fetchCraftingSystem(slug: Slug): Promise<SourceDetail> {
  const path = apiDetailPath('crafting-systems', slug)
  const craftingSystemResponseError = (response: unknown): string | null =>
    responseErrorMessage(() => toCraftingSystem(response as ApiCraftingSystemDetail, path))
  const response = await fetchValidatedApiJson(
    path,
    undefined,
    (response): response is ApiCraftingSystemDetail =>
      craftingSystemResponseError(response) === null,
    (invalidResponse) => craftingSystemResponseError(invalidResponse)!,
  )
  return toCraftingSystem(response, path)
}

export async function fetchVendor(slug: Slug): Promise<SourceDetail> {
  const path = apiDetailPath('vendors', slug)
  return toVendor(await fetchApiJson<ApiVendorDetail>(path), path)
}

export async function fetchEvent(slug: Slug): Promise<SourceDetail> {
  const path = apiDetailPath('events', slug)
  return toEvent(await fetchApiJson<ApiEventDetail>(path), path)
}
