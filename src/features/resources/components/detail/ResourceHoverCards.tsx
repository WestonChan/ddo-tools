import { CardDescription, BriefCardDescription } from './CardDescription'
import { useOpenItemFromCard, type OpenItem } from './useOpenItemFromCard'
import { itemCountLabel } from './itemCountLabel'

import type { CardReference } from './cardReferences'
import type { ReactNode } from 'react'

import { apiDetailPath, type Slug } from '../../../../lib/api'
import {
  SearchText,
  ApiErrorNotice,
  AugmentSlotDisplay,
  detailCardSection,
  type DetailCardDefinition,
  type DetailCardFact,
} from '../../../../components'
import { useQuest, useSet, useAugment, useSourceDetail } from '../../queries/useItems'
import type { SourceDetail, SourceDetailKind } from '../../queries/sources'

import { damageExpression } from './structuredRows'
import { useItemDetailDefinition } from './ItemDetailCard'
import { useItemCardContent } from './useItemCardContent'
import { slotName } from './slotName'

import { NoteBadges } from './NoteMarker'
import { resourceStatusDefinition } from './resourceStatusDefinition'
import {
  LinkedAugmentsView,
  AugmentEffectsView,
  SetTiersView,
  SourceQuestsView,
  AcceptedItemsView,
  SourceRecipesView,
  LinkedItemsView,
  DamageView,
} from './ResourceCardViews'
import { augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import { resourceCostLines } from './resourceCostLines'

export function useItemCard({
  slug,
  itemMatch,
  matchParameters,
  onOpenItem,
}: CardReference<'item'>): DetailCardDefinition {
  const openItem = useOpenItemFromCard(onOpenItem)
  const { item, status } = useItemCardContent(slug)
  return useItemDetailDefinition({ item, itemMatch, matchParameters, onOpenItem: openItem, status })
}

export function useAugmentDetailDefinition(augmentSlug: Slug): DetailCardDefinition {
  const augmentQuery = useAugment(augmentSlug)
  if (augmentQuery.error || !augmentQuery.data)
    return resourceStatusDefinition({
      kicker: 'Augment',
      name: 'Augment',
      facts: augmentFacts(),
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
  const sections = [
    detailCardSection({
      key: 'description',
      entries: description ? [description] : [],
      FullView: CardDescription,
      BriefView: BriefCardDescription,
    }),
    detailCardSection({
      key: 'enchantments',
      heading: 'Enchantments',
      entries: augment.effects.map((effect) => ({ effect, originName: augment.name })),
      FullView: AugmentEffectsView,
    }),
    detailCardSection({ key: 'damage', heading: 'Damage', entries: damage, FullView: DamageView }),
  ]
  return {
    kicker: 'Augment',
    name: augment.name,
    facts,
    sections,
    badges: <NoteBadges notes={augment.notes} />,
  }
}

function augmentFacts(
  augment?: NonNullable<ReturnType<typeof useAugment>['data']>,
): DetailCardFact[] {
  return [
    {
      label: 'ML',
      value:
        augment?.minimumLevel == null ? null : (
          <span className="num">
            <SearchText text={augment.minimumLevel} />
          </span>
        ),
    },
    {
      label: 'Slots',
      value: augment?.slots.length ? (
        <span className="resources-augment-slot-display">
          {augment.slots.map((slot, index) => (
            <AugmentSlotDisplay
              key={`${slot}-${index}`}
              family={slot.toLowerCase().startsWith('isle of dread:') ? 'dino' : 'standard'}
              label={slot}
              name={slotName({
                kind: augmentSlotSymbol('standard', slot) ? 'augment_socket' : 'crafting_slot',
                label: slot,
              })}
            />
          ))}
        </span>
      ) : null,
    },
  ]
}

export function useQuestDetailDefinition({
  questSlug,
  onOpenItem,
}: {
  questSlug: Slug
  onOpenItem?: OpenItem
}): DetailCardDefinition {
  const openItem = useOpenItemFromCard(onOpenItem)
  const questQuery = useQuest(questSlug)
  if (questQuery.error || !questQuery.data)
    return resourceStatusDefinition({
      kicker: 'Quest',
      name: 'Quest',
      facts: questFacts(),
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
  const uniqueItems = [...new Map(quest.items.map((item) => [item.slug, item])).values()]
  const facts = questFacts(quest)
  const sections = [
    detailCardSection({
      key: 'drops',
      heading: 'Drops here',
      entries: uniqueItems.map((item) => ({ ...item, onOpenItem: openItem })),
      FullView: LinkedItemsView,
      briefEntryLimit: 5,
    }),
  ]
  return { kicker: quest.isRaid ? 'Raid' : 'Quest', name: quest.name, facts, sections }
}

function questFacts(quest?: NonNullable<ReturnType<typeof useQuest>['data']>): DetailCardFact[] {
  const levels = [quest?.level, quest?.epicLevel].filter((level): level is number => level != null)
  return [
    { label: 'Level', value: levels.length > 0 ? levels.join(' / ') : null },
    { label: 'Pack', value: quest?.pack },
    { label: 'Patron', value: quest?.patron },
    { label: 'Raid', value: quest?.isRaid ? 'Yes' : null },
  ]
}

const SOURCE_CARD_LABELS: Record<SourceDetailKind, string> = {
  adventurePack: 'Adventure pack',
  questChain: 'Quest chain',
  saga: 'Saga',
  craftingSystem: 'Crafting system',
  vendor: 'Vendor',
  event: 'Event',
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
}: CardReference<SourceDetailKind>): DetailCardDefinition {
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

export function useSourceDetailDefinition(props: SourceDetailCardProps): DetailCardDefinition {
  const openItem = useOpenItemFromCard(props.onOpenItem)
  if (props.source === null)
    return resourceStatusDefinition({
      kicker: SOURCE_CARD_LABELS[props.kind],
      name: props.name,
      facts: sourceFacts(props.kind),
      status: props.status,
    })
  const source = props.source
  const owner =
    source.kind === 'vendor' || source.kind === 'craftingSystem'
      ? { kind: source.kind, slug: source.slug }
      : null
  const sections = [
    detailCardSection({
      key: 'quests',
      heading: 'Quests',
      entries: source.quests.map((quest) => ({ ...quest, onOpenItem: props.onOpenItem })),
      FullView: SourceQuestsView,
      briefEntryLimit: 5,
    }),
    detailCardSection({
      key: 'accepted-items',
      heading: 'Accepted items',
      entries:
        owner?.kind === 'vendor'
          ? [
              ...source.itemLists.map((list) => ({
                kind: 'itemList' as const,
                slug: list.slug,
                name: list.name,
                count: itemCountLabel(list.items.length),
              })),
              ...source.itemRules.map((rule) => ({
                kind: 'itemRule' as const,
                slug: rule.slug,
                name: rule.name,
                count: `matches ${itemCountLabel(rule.itemCount)}`,
              })),
            ].map((definition) => ({
              ...definition,
              owner,
              onOpenItem: openItem,
            }))
          : [],
      FullView: AcceptedItemsView,
    }),
    detailCardSection({
      key: 'items',
      heading: source.kind === 'questChain' || source.kind === 'saga' ? 'Rewards' : 'Items',
      entries: source.items.map((item) => ({
        ...item,
        price: resourceCostLines(item.price, owner, openItem),
        onOpenItem: openItem,
      })),
      FullView: LinkedItemsView,
      briefEntryLimit: 5,
    }),
    detailCardSection({
      key: 'recipes',
      heading: 'Recipes',
      entries: source.recipes.map((recipe) => ({
        recipe,
        owner,
        onOpenItem: openItem,
      })),
      FullView: SourceRecipesView,
      briefEntryLimit: 5,
    }),
  ]
  return {
    kicker: SOURCE_CARD_LABELS[source.kind],
    name: source.name,
    facts: sourceFacts(source.kind, source),
    sections,
  }
}

function sourceFacts(kind: SourceDetailKind, source?: SourceDetail): DetailCardFact[] {
  switch (kind) {
    case 'adventurePack':
      return [
        {
          label: 'Free to play',
          value: source?.isFreeToPlay == null ? null : source.isFreeToPlay ? 'Yes' : 'No',
        },
      ]
    case 'questChain':
    case 'saga':
      return [{ label: 'Pack', value: source?.pack }]
    case 'craftingSystem':
      return [
        { label: 'Pack', value: source?.pack },
        { label: 'NPC', value: source?.npc },
        { label: 'Ingredients', value: source?.ingredientCount },
      ]
    case 'vendor':
      return [
        { label: 'Pack', value: source?.pack },
        { label: 'Location', value: source?.location },
      ]
    case 'event':
      return [{ label: 'Items', value: source?.items.length }]
  }
}

export function useSetDetailDefinition({
  setSlug,
  onOpenItem,
}: {
  setSlug: Slug
  onOpenItem?: OpenItem
}): DetailCardDefinition {
  const openItem = useOpenItemFromCard(onOpenItem)
  const setQuery = useSet(setSlug)
  if (setQuery.error || !setQuery.data)
    return resourceStatusDefinition({
      kicker: 'Set',
      name: 'Set',
      facts: setFacts(),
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
  const sections = [
    detailCardSection({
      key: 'set-bonuses',
      heading: 'Set bonuses',
      entries: set.tiers.map((tier) => ({ ...tier, originName: set.name })),
      FullView: SetTiersView,
    }),
    detailCardSection({
      key: 'items',
      heading: 'Items',
      entries: set.items.map((item) => ({ ...item, onOpenItem: openItem })),
      FullView: LinkedItemsView,
      briefEntryLimit: 5,
    }),
    detailCardSection({
      key: 'augments',
      heading: 'Augments',
      entries: set.augments,
      FullView: LinkedAugmentsView,
      briefEntryLimit: 5,
    }),
  ]
  return {
    kicker: 'Set',
    name: set.name,
    facts,
    sections,
    badges: <NoteBadges notes={set.notes} />,
  }
}

function setFacts(pieceCount?: number, tierCount?: number): DetailCardFact[] {
  return [
    { label: 'Pieces', value: pieceCount || null },
    { label: 'Bonus tiers', value: tierCount },
  ]
}
