import { useOpenItemFromCard, type OpenItem } from './useOpenItemFromCard'

import type { QuestDetail } from '../../queries/quests'
import type { CardReference, ItemDefinitionOwner } from './cardReferences'
import type { ComponentProps, ReactNode } from 'react'

import { apiDetailPath, type Slug } from '../../../../lib/api'
import { ApiErrorNotice } from '../../../../components'
import { useQuest, useSet, useAugment, useSourceDetail } from '../../queries/useItems'
import type { SourceDetail, SourceDetailKind } from '../../queries/sources'

import { damageExpression } from './structuredRows'
import { useItemDetailDefinition } from './ItemDetailCard'
import { useItemCardContent } from './useItemCardContent'

import type { CardSections } from './cardSections'
import type { CardListRow } from './CardListRow'
import type { ResourceDefinition } from './ResourceCard'
import type { CardFacts } from './cardFacts'
import { resourceStatusDefinition } from './resourceStatusDefinition'
import { effectLines, setTiers } from './enchantmentRows'

export function useItemCard({
  slug,
  itemMatch,
  matchParameters,
  onOpenItem,
}: CardReference<'item'>): ResourceDefinition {
  const openItem = useOpenItemFromCard(onOpenItem)
  const { item, status } = useItemCardContent(slug)
  return useItemDetailDefinition({ item, itemMatch, matchParameters, onOpenItem: openItem, status })
}

export function useAugmentDetailDefinition(augmentSlug: Slug): ResourceDefinition {
  const augmentQuery = useAugment(augmentSlug)
  if (augmentQuery.error || !augmentQuery.data)
    return resourceStatusDefinition({
      kind: 'augment',
      name: 'Augment',
      status: augmentQuery.error ? (
        <ApiErrorNotice
          error={augmentQuery.error}
          path={apiDetailPath('augments', augmentSlug)}
          missingResourceName="augment"
          onRetry={() => void augmentQuery.refetch()}
        />
      ) : augmentQuery.isPending ? (
        'Loading augment…'
      ) : (
        'Augment unavailable'
      ),
    })
  const augment = augmentQuery.data
  const facts = augmentFacts(augment)
  const damage = augment.modifiers.flatMap((modifier) => {
    const expression = damageExpression(modifier)
    return expression ? [expression] : []
  })
  const description = augment.effectDescription || augment.description
  const sections = {
    description: description ? [description] : [],
    'enchantment-lines': effectLines(augment.effects, augment.name),
    damage,
  }
  return {
    kind: 'augment',
    name: augment.name,
    facts,
    sections,
    notes: augment.notes,
  }
}

function augmentFacts(augment: NonNullable<ReturnType<typeof useAugment>['data']>): CardFacts {
  return { minimumLevel: augment.minimumLevel, slots: augment.slots }
}

function itemRow(
  item: QuestDetail['items'][number],
  onOpenItem: OpenItem,
  owner: ItemDefinitionOwner | null = null,
): ComponentProps<typeof CardListRow> {
  return { ...item, owner, card: { kind: 'item', slug: item.slug, onOpenItem } }
}

function augmentRow(
  augment: QuestDetail['augments'][number],
  onOpenItem: OpenItem,
  owner: ItemDefinitionOwner | null = null,
): ComponentProps<typeof CardListRow> {
  return { ...augment, owner, onOpenItem, card: { kind: 'augment', slug: augment.slug } }
}

function lootSections(
  loot: Pick<QuestDetail, 'items' | 'augments' | 'vendorOffers'>,
  openItem: OpenItem,
  owner: ItemDefinitionOwner | null = null,
): CardSections {
  return {
    items: loot.items.map((item) => itemRow(item, openItem, owner)),
    augments: loot.augments.map((augment) => augmentRow(augment, openItem, owner)),
    'vendor-offers': loot.vendorOffers.map(({ vendor, items, augments }) => {
      const seller = { kind: 'vendor' as const, slug: vendor.slug }
      return {
        vendor: { ...seller, name: vendor.name, onOpenItem: openItem },
        rows: [
          ...items.map((item) => itemRow(item, openItem, seller)),
          ...augments.map((augment) => augmentRow(augment, openItem, seller)),
        ],
      }
    }),
  }
}

export function useQuestDetailDefinition({
  questSlug,
  onOpenItem,
}: {
  questSlug: Slug
  onOpenItem?: OpenItem
}): ResourceDefinition {
  const openItem = useOpenItemFromCard(onOpenItem)
  const questQuery = useQuest(questSlug)
  if (questQuery.error || !questQuery.data)
    return resourceStatusDefinition({
      kind: 'quest',
      name: 'Quest',
      status: questQuery.error ? (
        <ApiErrorNotice
          error={questQuery.error}
          path={apiDetailPath('quests', questSlug)}
          missingResourceName="quest"
          onRetry={() => void questQuery.refetch()}
        />
      ) : questQuery.isPending ? (
        'Loading quest…'
      ) : (
        'Quest unavailable'
      ),
    })
  const quest = questQuery.data
  return {
    kind: 'quest',
    itemsHeading: 'Drops here',
    name: quest.name,
    facts: questFacts(quest),
    sections: lootSections(quest, openItem),
  }
}

function questFacts(quest: NonNullable<ReturnType<typeof useQuest>['data']>): CardFacts {
  const levels = [quest.level, quest.epicLevel].filter((level): level is number => level != null)
  return { level: levels, pack: quest.pack, patron: quest.patron, raid: quest.isRaid }
}

const SOURCE_PATHS = {
  adventurePack: 'adventure-packs',
  questChain: 'quest-chains',
  saga: 'sagas',
  craftingSystem: 'crafting-systems',
  vendor: 'vendors',
  event: 'events',
} as const

export function useSourceCard({
  kind,
  slug,
  name,
  onOpenItem,
}: CardReference<SourceDetailKind>): ResourceDefinition {
  const query = useSourceDetail(kind, slug)
  return useSourceDetailDefinition(
    query.data && !query.error
      ? { source: query.data, onOpenItem }
      : {
          source: null,
          kind,
          name,
          status: query.error ? (
            <ApiErrorNotice
              error={query.error}
              path={apiDetailPath(SOURCE_PATHS[kind], slug)}
              missingResourceName="source"
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            'Loading source…'
          ) : (
            'Source unavailable'
          ),
        },
  )
}

export type SourceDetailCardProps =
  | { source: SourceDetail; onOpenItem?: OpenItem }
  | {
      source: null
      kind: SourceDetailKind
      name: string
      status: ReactNode
      onOpenItem?: OpenItem
    }

export function useSourceDetailDefinition(props: SourceDetailCardProps): ResourceDefinition {
  const openItem = useOpenItemFromCard(props.onOpenItem)
  if (props.source === null)
    return resourceStatusDefinition({
      kind: props.kind,
      name: props.name,
      status: props.status,
    })
  const source = props.source
  const owner =
    source.kind === 'vendor' || source.kind === 'craftingSystem'
      ? { kind: source.kind, slug: source.slug }
      : null
  const sections = {
    quests: source.quests.map(({ slug, name, level }) => ({
      name,
      level,
      card: { kind: 'quest' as const, slug, onOpenItem: props.onOpenItem },
    })),
    'accepted-items':
      owner?.kind === 'vendor'
        ? [
            ...source.itemLists.map((list) => ({
              kind: 'itemList' as const,
              slug: list.slug,
              name: list.name,
              count: list.items.length,
            })),
            ...source.itemRules.map((rule) => ({
              kind: 'itemRule' as const,
              slug: rule.slug,
              name: rule.name,
              count: rule.itemCount,
            })),
          ].map(({ count, ...definition }) => ({
            name: definition.name,
            count,
            card: { ...definition, owner, onOpenItem: openItem },
          }))
        : [],
    ...lootSections(source, openItem, owner),
    recipes: source.recipes.map((recipe) => ({
      recipe,
      owner,
      onOpenItem: openItem,
    })),
  }
  return {
    kind: source.kind,
    itemsHeading:
      source.kind === 'event' || source.kind === 'questChain' || source.kind === 'saga'
        ? 'Rewards'
        : 'Items',
    name: source.name,
    facts: sourceFacts(source, props.onOpenItem),
    sections,
  }
}

function sourceFacts(source: SourceDetail, onOpenItem?: OpenItem): CardFacts {
  switch (source.kind) {
    case 'adventurePack':
      return {
        freeToPlay: source.isFreeToPlay == null ? null : source.isFreeToPlay ? 'Yes' : 'No',
      }
    case 'questChain':
    case 'saga':
      return { pack: source.pack }
    case 'craftingSystem':
      return { pack: source.pack, npc: source.npc, ingredients: source.ingredientCount }
    case 'vendor':
      return {
        pack: source.pack,
        quest: source.quest ? [{ kind: 'quest', ...source.quest, onOpenItem }] : null,
        event: source.event ? [{ kind: 'event', ...source.event, onOpenItem }] : null,
        location: source.location,
      }
    case 'event':
      return { items: source.itemCount, augments: source.augmentCount || null }
  }
}

export function useSetDetailDefinition({
  setSlug,
  onOpenItem,
}: {
  setSlug: Slug
  onOpenItem?: OpenItem
}): ResourceDefinition {
  const openItem = useOpenItemFromCard(onOpenItem)
  const setQuery = useSet(setSlug)
  if (setQuery.error || !setQuery.data)
    return resourceStatusDefinition({
      kind: 'set',
      name: 'Set',
      status: setQuery.error ? (
        <ApiErrorNotice
          error={setQuery.error}
          path={apiDetailPath('sets', setSlug)}
          missingResourceName="set"
          onRetry={() => void setQuery.refetch()}
        />
      ) : setQuery.isPending ? (
        'Loading set…'
      ) : (
        'Set unavailable'
      ),
    })
  const set = setQuery.data
  const facts = setFacts(set.items.length + set.augments.length, set.tiers.length)
  const sections = {
    'set-bonuses': setTiers(set.tiers, set.name),
    items: set.items.map((item) => itemRow(item, openItem)),
    augments: set.augments.map((augment) => augmentRow(augment, openItem)),
  }
  return {
    kind: 'set',
    name: set.name,
    facts,
    sections,
    notes: set.notes,
  }
}

function setFacts(pieceCount: number, tierCount: number): CardFacts {
  return { pieces: pieceCount || null, bonusTiers: tierCount }
}
