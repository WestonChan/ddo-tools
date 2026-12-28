import { RecipeRow } from './RecipeRow'
import type { RecipeRowProps } from './RecipeRowViews'
import { useOpenItemFromCard, type OpenItem } from './useOpenItemFromCard'
import { itemCountLabel } from './itemCountLabel'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'
import { ItemDefinitionHoverAnchor } from './ItemDefinitionHoverAnchor'
import type { ComponentProps, JSX, ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { apiDetailPath, type Slug, type ApiQueryParameters } from '../../../../lib/api'
import {
  createHoverCard,
  SearchText,
  ApiErrorNotice,
  AugmentSlotDisplay,
  StructuredDetailCard,
  CostLineList,
  detailCardSection,
  type DetailCardDefinition,
  type DetailCardFact,
  DetailValueRow,
  SeparatedFacts,
  WikiLinkIcon,
  useHoverCard,
  NESTED_CARD_OPEN_DELAY_MS,
} from '../../../../components'
import {
  useQuest,
  useSet,
  useAugment,
  useAdventurePack,
  useQuestChain,
  useSaga,
  useCraftingSystem,
  useVendor,
  useEvent,
  prefetchItemCard,
  isItemCardReady,
  prefetchEffect,
  isEffectReady,
  isDetailQueryReady,
  questDetailQueryOptions,
  sourceDetailQueryOptions,
} from '../../queries/useItems'
import type { SourceDetail, SourceDetailKind, SourceQuest } from '../../queries/sources'
import type { Effect, ItemMatch } from '../../queries/items'
import { augmentHoverCardOptions } from './augmentHoverCardOptions'
import type { EntityReference } from '../../queries/entityReferences'
import type { SetDetail, SetTier } from '../../queries/sets'
import { effectDamageText, effectValue, damageExpression } from './structuredRows'
import { ItemHoverCard } from './ItemDetailCard'
import { useItemCardContent } from './useItemCardContent'
import { slotName } from './slotName'
import { BonusHoverCard } from './BonusDetailCard'
import { EffectRowLabel } from './EffectRowLabel'
import { NoteBadges } from './NoteMarker'
import { resourceStatusDefinition } from './resourceStatusDefinition'
import { DamageView, DescriptionView } from './ResourceCardViews'
import { augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import type { CostLine } from '../../../../lib/costLine'

export function ItemHoverContent({
  itemSlug,
  itemMatch,
  matchParameters,
  onOpenItem,
}: {
  itemSlug: Slug
  itemMatch?: ItemMatch | null
  matchParameters?: ApiQueryParameters
  onOpenItem?: OpenItem
}): JSX.Element {
  const openItem = useOpenItemFromCard(onOpenItem)
  const { item, status } = useItemCardContent(itemSlug)
  return (
    <ItemHoverCard
      item={item}
      itemMatch={itemMatch}
      matchParameters={matchParameters}
      onOpenItem={openItem}
      status={status}
    />
  )
}

function useAugmentDetailDefinition(augmentSlug: Slug): DetailCardDefinition {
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
      key: 'enchantments',
      heading: 'Enchantments',
      entries: augment.effects.map((effect) => ({ effect, originName: augment.name })),
      FullView: AugmentEffectsView,
    }),
    detailCardSection({ key: 'damage', heading: 'Damage', entries: damage, FullView: DamageView }),
    detailCardSection({
      key: 'description',
      heading: 'Description',
      entries: description ? [description] : [],
      FullView: DescriptionView,
    }),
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

export function AugmentDetailCard({ augmentSlug }: { augmentSlug: Slug }): JSX.Element {
  const definition = useAugmentDetailDefinition(augmentSlug)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function AugmentHoverCard({ augmentSlug }: { augmentSlug: Slug }): JSX.Element {
  const definition = useAugmentDetailDefinition(augmentSlug)
  return <StructuredDetailCard variant="hover" {...definition} />
}

function AugmentEffectsView({
  entries,
}: {
  entries: readonly { effect: Effect; originName: string }[]
}): JSX.Element {
  return (
    <>
      {entries.map(({ effect, originName }) => (
        <EffectCardRow
          key={`${effect.slug}-${effect.sortOrder}`}
          effect={effect}
          originName={originName}
          typePresentation="tag"
        />
      ))}
    </>
  )
}

function EffectCardRow({
  effect,
  originName,
  emptyCell,
  typePresentation,
}: {
  effect: Effect
  originName: string
  emptyCell?: string
  typePresentation?: 'tag'
}): JSX.Element {
  const queryClient = useQueryClient()
  const { nameProps, keyboardProps } = useHoverCard(
    createHoverCard({
      kind: 'enchantment',
      delayMs: NESTED_CARD_OPEN_DELAY_MS,
      prefetch: () => prefetchEffect(queryClient, effect.slug),
      isReady: () => isEffectReady(queryClient, effect.slug),
      render: () => <BonusHoverCard effect={effect} originName={originName} />,
    }),
    {
      isRow: true,
      getFocusElement: (name) => name.closest<HTMLElement>('.resources-hover-effect-row'),
    },
  )
  return (
    <div
      className="resources-hover-effect-row focus-ring-row focus-ring-row--inert focus-ring-proxy"
      tabIndex={0}
      {...keyboardProps}
    >
      <DetailValueRow
        label={<EffectRowLabel name={effect.name} notes={effect.notes} nameProps={nameProps} />}
        value={effectValue(effect) ?? emptyCell ?? ''}
        type={effect.bonusType ?? emptyCell}
        typePresentation={typePresentation}
        className="hover-card-row"
      />
      {effect.damage.map((damage, index) => (
        <span key={index} className="resources-effect-damage">
          <SearchText text={effectDamageText(damage)} />
        </span>
      ))}
    </div>
  )
}

export function QuestHoverAnchor({
  questSlug,
  onOpenItem,
  children,
}: {
  questSlug: Slug
  onOpenItem?: OpenItem
  children: ReactNode
}): JSX.Element {
  const queryClient = useQueryClient()
  const card = createHoverCard({
    kind: 'quest',
    delayMs: NESTED_CARD_OPEN_DELAY_MS,
    prefetch: () => queryClient.ensureQueryData(questDetailQueryOptions(questSlug)),
    isReady: () => isDetailQueryReady(queryClient, questDetailQueryOptions(questSlug)),
    render: () => <QuestHoverCard questSlug={questSlug} onOpenItem={onOpenItem} />,
  })
  return (
    <ResourceHoverAnchor card={card} hasInlineText={false}>
      {children}
    </ResourceHoverAnchor>
  )
}

function useQuestDetailDefinition({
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

export function QuestDetailCard(props: { questSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useQuestDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function QuestHoverCard(props: { questSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useQuestDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

type LinkedItem = {
  slug: Slug
  name: string
  slot?: string
  minimumLevel?: number | null
  isRareLoot?: boolean
  chest?: string | null
  price?: CostLine[]
  tier?: string | null
  pack?: string | null
  onOpenItem: OpenItem
}

export function LinkedItemsView({ entries }: { entries: readonly LinkedItem[] }): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      {entries.map(({ slug, name, onOpenItem, ...facts }) => (
        <LinkedPieceRow key={slug} {...facts}>
          <LinkedItemName slug={slug} name={name} onOpenItem={onOpenItem} />
        </LinkedPieceRow>
      ))}
    </div>
  )
}

function LinkedAugmentsView({
  entries,
}: {
  entries: Readonly<SetDetail['augments']>
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      {entries.map(({ slug, name, minimumLevel }) => (
        <LinkedPieceRow key={slug} minimumLevel={minimumLevel}>
          <LinkedAugmentName slug={slug} name={name} />
        </LinkedPieceRow>
      ))}
    </div>
  )
}

function LinkedItemName({
  slug,
  name,
  onOpenItem,
}: Pick<LinkedItem, 'slug' | 'name' | 'onOpenItem'>): JSX.Element {
  const queryClient = useQueryClient()
  const card = createHoverCard({
    kind: 'item',
    delayMs: NESTED_CARD_OPEN_DELAY_MS,
    prefetch: () => prefetchItemCard(queryClient, slug),
    isReady: () => isItemCardReady(queryClient, slug),
    render: () => <ItemHoverContent itemSlug={slug} onOpenItem={onOpenItem} />,
  })
  return (
    <ResourceHoverAnchor card={card} hasInlineText onOpen={() => onOpenItem(slug, name)}>
      {name}
    </ResourceHoverAnchor>
  )
}

function LinkedAugmentName({ slug, name }: EntityReference): JSX.Element {
  const queryClient = useQueryClient()
  return (
    <ResourceHoverAnchor card={augmentHoverCardOptions(queryClient, slug)} hasInlineText>
      {name}
    </ResourceHoverAnchor>
  )
}

export function LinkedPieceRow({
  children,
  slot,
  minimumLevel,
  isRareLoot,
  chest,
  price = [],
  tier,
  pack,
}: Omit<LinkedItem, 'slug' | 'name' | 'onOpenItem'> & { children: ReactNode }): JSX.Element {
  const facts = [
    minimumLevel != null && `ML ${minimumLevel}`,
    chest,
    isRareLoot && 'Rare',
    tier,
    pack,
  ]
  return (
    <div className="resources-hover-row resources-source-item-row hover-card-row">
      <span>{children}</span>
      {slot && (
        <span>
          <SearchText text={slot} />
        </span>
      )}
      {facts.some(Boolean) && (
        <span className="resources-source-item-details">
          <SeparatedFacts facts={facts} />
        </span>
      )}
      <CostLineList
        lines={price.map((line, index) => ({
          key: index,
          quantity: line.quantity,
          name: line.name,
        }))}
      />
    </div>
  )
}

export type SourceHoverKind = SourceDetailKind | 'challengePack' | 'starter'

const SOURCE_CARD_LABELS: Record<SourceDetailKind, string> = {
  adventurePack: 'Adventure pack',
  questChain: 'Quest chain',
  saga: 'Saga',
  craftingSystem: 'Crafting system',
  vendor: 'Vendor',
  event: 'Event',
}

export function SourceHoverAnchor({
  kind,
  slug,
  name,
  wikiUrl,
  onOpenItem,
  children,
}: {
  kind: SourceHoverKind
  slug: Slug | null
  name: string
  wikiUrl?: string | null
  onOpenItem?: OpenItem
  children: ReactNode
}): JSX.Element {
  const queryClient = useQueryClient()
  const isHint = kind === 'challengePack' || kind === 'starter' || slug === null
  const card = createHoverCard({
    kind: isHint ? 'hint' : kind,
    delayMs: NESTED_CARD_OPEN_DELAY_MS,
    prefetch:
      kind === 'challengePack' || kind === 'starter' || slug === null
        ? undefined
        : () => queryClient.ensureQueryData(sourceDetailQueryOptions(kind, slug)),
    isReady:
      kind === 'challengePack' || kind === 'starter' || slug === null
        ? undefined
        : () => isDetailQueryReady(queryClient, sourceDetailQueryOptions(kind, slug)),
    render: () =>
      isHint ? (
        <span className="resources-source-hint">
          <strong>{name}</strong>
          <WikiLinkIcon href={wikiUrl ?? undefined} pageName={name} />
        </span>
      ) : (
        <SourceHoverContent kind={kind} slug={slug} name={name} onOpenItem={onOpenItem} />
      ),
  })
  return (
    <ResourceHoverAnchor card={card} hasInlineText={false}>
      {children}
    </ResourceHoverAnchor>
  )
}

export function SourceHoverContent({
  kind,
  slug,
  name,
  onOpenItem,
}: {
  kind: SourceDetailKind
  slug: Slug
  name: string
  onOpenItem?: OpenItem
}): JSX.Element {
  switch (kind) {
    case 'adventurePack':
      return <AdventurePackHoverContent slug={slug} name={name} onOpenItem={onOpenItem} />
    case 'questChain':
      return <QuestChainHoverContent slug={slug} name={name} onOpenItem={onOpenItem} />
    case 'saga':
      return <SagaHoverContent slug={slug} name={name} onOpenItem={onOpenItem} />
    case 'craftingSystem':
      return <CraftingSystemHoverContent slug={slug} name={name} onOpenItem={onOpenItem} />
    case 'vendor':
      return <VendorHoverContent slug={slug} name={name} onOpenItem={onOpenItem} />
    case 'event':
      return <EventHoverContent slug={slug} name={name} onOpenItem={onOpenItem} />
  }
}

function LoadedSourceCard({
  query,
  path,
  kind,
  name,
  onOpenItem,
}: {
  query: {
    data: SourceDetail | undefined
    isPending: boolean
    error: unknown
    refetch: () => unknown
  }
  path: string
  kind: SourceDetailKind
  name: string
  onOpenItem?: OpenItem
}): JSX.Element {
  if (query.error || !query.data)
    return (
      <SourceHoverCard
        source={null}
        kind={kind}
        name={name}
        status={
          query.error ? (
            <ApiErrorNotice
              error={query.error}
              path={path}
              missingResourceName="source"
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            'Loading source…'
          ) : (
            'Source unavailable'
          )
        }
      />
    )
  const source = query.data
  return <SourceHoverCard source={source} onOpenItem={onOpenItem} />
}

type SourceDetailCardProps =
  | { source: SourceDetail; onOpenItem?: OpenItem }
  | {
      source: null
      kind: SourceDetailKind
      name: string
      status: ReactNode
      onOpenItem?: OpenItem
    }

function useSourceDetailDefinition(props: SourceDetailCardProps): DetailCardDefinition {
  const openItem = useOpenItemFromCard(props.onOpenItem)
  if (props.source === null)
    return resourceStatusDefinition({
      kicker: SOURCE_CARD_LABELS[props.kind],
      name: props.name,
      facts: sourceFacts(props.kind),
      status: props.status,
    })
  const source = props.source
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
        source.kind === 'vendor'
          ? [
              ...source.itemLists.map((list) => ({
                target: 'itemList' as const,
                slug: list.slug,
                name: list.name,
                count: itemCountLabel(list.items.length),
              })),
              ...source.itemRules.map((rule) => ({
                target: 'itemRule' as const,
                slug: rule.slug,
                name: rule.name,
                count: `matches ${itemCountLabel(rule.itemCount)}`,
              })),
            ].map((definition) => ({
              ...definition,
              owner: { kind: 'vendor' as const, slug: source.slug },
              onOpenItem: openItem,
              hasInlineText: false,
            }))
          : [],
      FullView: AcceptedItemsView,
    }),
    detailCardSection({
      key: 'items',
      heading: source.kind === 'questChain' || source.kind === 'saga' ? 'Rewards' : 'Items',
      entries: source.items.map((item) => ({ ...item, onOpenItem: openItem })),
      FullView: LinkedItemsView,
      briefEntryLimit: 5,
    }),
    detailCardSection({
      key: 'recipes',
      heading: 'Recipes',
      entries: source.recipes.map((recipe) => ({
        recipe,
        owner: source.kind === 'craftingSystem' ? { kind: source.kind, slug: source.slug } : null,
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

export function SourceDetailCard(props: SourceDetailCardProps): JSX.Element {
  const definition = useSourceDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function SourceHoverCard(props: SourceDetailCardProps): JSX.Element {
  const definition = useSourceDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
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

function SourceQuestsView({
  entries,
}: {
  entries: readonly (SourceQuest & { onOpenItem?: OpenItem })[]
}): JSX.Element {
  return (
    <div className="resources-hover-rows">
      {entries.map((quest) => (
        <div key={quest.slug} className="resources-hover-row hover-card-row">
          <QuestHoverAnchor questSlug={quest.slug} onOpenItem={quest.onOpenItem}>
            {quest.name}
          </QuestHoverAnchor>
          <span>
            <SearchText text={quest.level === null ? '' : `Level ${quest.level}`} />
          </span>
        </div>
      ))}
    </div>
  )
}

function AcceptedItemsView({
  entries,
}: {
  entries: readonly (ComponentProps<typeof ItemDefinitionHoverAnchor> & { count: string })[]
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-accepted-items">
      {entries.map(({ count, ...definition }) => (
        <div
          key={`${definition.target}-${definition.slug}`}
          className="resources-hover-row hover-card-row"
        >
          <ItemDefinitionHoverAnchor {...definition} hasInlineText />
          <span>
            <SearchText text={count} />
          </span>
        </div>
      ))}
    </div>
  )
}

function SourceRecipesView({ entries }: { entries: readonly RecipeRowProps[] }): JSX.Element {
  return (
    <div className="resources-hover-rows">
      {entries.map((entry, index) => (
        <RecipeRow key={index} {...entry} />
      ))}
    </div>
  )
}

function AdventurePackHoverContent({
  slug,
  name,
  onOpenItem,
}: {
  slug: Slug
  name: string
  onOpenItem?: OpenItem
}): JSX.Element {
  const query = useAdventurePack(slug)
  return (
    <LoadedSourceCard
      query={query}
      path={apiDetailPath('adventure-packs', slug)}
      kind="adventurePack"
      name={name}
      onOpenItem={onOpenItem}
    />
  )
}

function QuestChainHoverContent({
  slug,
  name,
  onOpenItem,
}: {
  slug: Slug
  name: string
  onOpenItem?: OpenItem
}): JSX.Element {
  const query = useQuestChain(slug)
  return (
    <LoadedSourceCard
      query={query}
      path={apiDetailPath('quest-chains', slug)}
      kind="questChain"
      name={name}
      onOpenItem={onOpenItem}
    />
  )
}

function SagaHoverContent({
  slug,
  name,
  onOpenItem,
}: {
  slug: Slug
  name: string
  onOpenItem?: OpenItem
}): JSX.Element {
  const query = useSaga(slug)
  return (
    <LoadedSourceCard
      query={query}
      path={apiDetailPath('sagas', slug)}
      kind="saga"
      name={name}
      onOpenItem={onOpenItem}
    />
  )
}

function CraftingSystemHoverContent({
  slug,
  name,
  onOpenItem,
}: {
  slug: Slug
  name: string
  onOpenItem?: OpenItem
}): JSX.Element {
  const query = useCraftingSystem(slug)
  return (
    <LoadedSourceCard
      query={query}
      path={apiDetailPath('crafting-systems', slug)}
      kind="craftingSystem"
      name={name}
      onOpenItem={onOpenItem}
    />
  )
}

function VendorHoverContent({
  slug,
  name,
  onOpenItem,
}: {
  slug: Slug
  name: string
  onOpenItem?: OpenItem
}): JSX.Element {
  const query = useVendor(slug)
  return (
    <LoadedSourceCard
      query={query}
      path={apiDetailPath('vendors', slug)}
      kind="vendor"
      name={name}
      onOpenItem={onOpenItem}
    />
  )
}

function EventHoverContent({
  slug,
  name,
  onOpenItem,
}: {
  slug: Slug
  name: string
  onOpenItem?: OpenItem
}): JSX.Element {
  const query = useEvent(slug)
  return (
    <LoadedSourceCard
      query={query}
      path={apiDetailPath('events', slug)}
      kind="event"
      name={name}
      onOpenItem={onOpenItem}
    />
  )
}

function useSetDetailDefinition({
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
    detailCardSection({
      key: 'set-bonuses',
      heading: 'Set bonuses',
      entries: set.tiers.map((tier) => ({ ...tier, originName: set.name })),
      FullView: SetTiersView,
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

export function SetDetailCard(props: { setSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useSetDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function SetHoverCard(props: { setSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useSetDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

function SetTiersView({
  entries,
}: {
  entries: readonly (SetTier & { originName: string })[]
}): JSX.Element {
  return (
    <>
      {entries.map((tier) => (
        <div key={tier.equippedCount}>
          <div className="resources-set-tier hover-card-row">
            <span>
              <SearchText text={`${tier.equippedCount} pieces`} />
            </span>
          </div>
          {tier.effects.map((effect) => (
            <EffectCardRow
              key={`${effect.slug}-${effect.sortOrder}`}
              effect={effect}
              originName={tier.originName}
              emptyCell="—"
            />
          ))}
        </div>
      ))}
    </>
  )
}
