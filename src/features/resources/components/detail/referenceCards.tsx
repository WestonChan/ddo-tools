import type { ReactNode } from 'react'
import type { QueryClient, FetchQueryOptions, QueryKey } from '@tanstack/react-query'
import {
  createHoverCard,
  NESTED_CARD_OPEN_DELAY_MS,
  WikiLinkIcon,
  type HoverCard,
} from '../../../../components'
import type { Slug } from '../../../../lib/api'
import type { ItemSource } from '../../queries/items'
import type { OpenItem } from './useOpenItemFromCard'
import type { SourceDetailKind } from '../../queries/sources'
import {
  augmentDetailQueryOptions,
  questDetailQueryOptions,
  setDetailQueryOptions,
  sourceDetailQueryOptions,
  prefetchEffect,
  isEffectReady,
  prefetchItemCard,
  isItemCardReady,
  isDetailQueryReady,
} from '../../queries/useItems'
import { socketTypesQueryOptions } from '../../queries/itemFilterVocabularies'
import type { CardReference, CardKind, CardIdentity, NameCard } from './cardReferences'
import { OwnedItemDefinitionCard } from './ItemAcceptanceCards'
import {
  ItemHoverContent,
  QuestHoverCard,
  AugmentHoverCard,
  SetHoverCard,
  SourceHoverContent,
} from './ResourceHoverCards'
import { BonusHoverCard } from './BonusDetailCard'
import { SocketHoverCard } from './SocketHoverCard'

interface CardRequest {
  prefetch: (client: QueryClient, nearbySlugs?: () => Slug[]) => Promise<unknown>
  isReady: (client: QueryClient) => boolean
}
interface ReferenceCard<Kind extends CardKind> {
  request: (identity: CardIdentity<Kind>) => CardRequest | null
  render: (reference: CardReference<Kind>) => ReactNode
}
function detailRequest<Detail, Key extends QueryKey>(
  query: () => FetchQueryOptions<Detail, Error, Detail, Key>,
): CardRequest {
  return {
    prefetch: (client) => client.ensureQueryData(query()),
    isReady: (client) => isDetailQueryReady(client, query()),
  }
}

const sourceCard: ReferenceCard<SourceDetailKind> = {
  request: ({ kind, slug }) => detailRequest(() => sourceDetailQueryOptions(kind, slug)),
  render: (reference) => <SourceHoverContent {...reference} />,
}
const definitionCard: ReferenceCard<'itemList' | 'itemRule'> = {
  request: ({ owner }) => detailRequest(() => sourceDetailQueryOptions(owner.kind, owner.slug)),
  render: (reference) => <OwnedItemDefinitionCard {...reference} />,
}

export const REFERENCE_CARDS: { [Kind in CardKind]: ReferenceCard<Kind> } = {
  item: {
    request: ({ slug }) => ({
      prefetch: (client, nearby) =>
        nearby ? prefetchItemCard(client, slug, nearby()) : prefetchItemCard(client, slug),
      isReady: (client) => isItemCardReady(client, slug),
    }),
    render: ({ slug, itemMatch, matchParameters, onOpenItem }) => (
      <ItemHoverContent
        itemSlug={slug}
        itemMatch={itemMatch}
        matchParameters={matchParameters}
        onOpenItem={onOpenItem}
      />
    ),
  },
  itemList: definitionCard,
  itemRule: definitionCard,
  augment: {
    request: ({ slug }) => detailRequest(() => augmentDetailQueryOptions(slug)),
    render: ({ slug }) => <AugmentHoverCard augmentSlug={slug} />,
  },
  enchantment: {
    request: (identity) => {
      if ('enhancement' in identity) return null
      const slug = 'effect' in identity ? identity.effect.slug : identity.slug
      return {
        prefetch: (client, nearby) =>
          nearby ? prefetchEffect(client, slug, nearby()) : prefetchEffect(client, slug),
        isReady: (client) => isEffectReady(client, slug),
      }
    },
    render: (reference) =>
      'slug' in reference ? (
        <BonusHoverCard
          detailSlug={reference.slug}
          matchedAlias={reference.matchedAlias}
          bonusType={reference.bonusType}
        />
      ) : (
        <BonusHoverCard {...reference} />
      ),
  },
  set: {
    request: ({ slug }) => detailRequest(() => setDetailQueryOptions(slug)),
    render: ({ slug, onOpenItem }) => <SetHoverCard setSlug={slug} onOpenItem={onOpenItem} />,
  },
  quest: {
    request: ({ slug }) => detailRequest(() => questDetailQueryOptions(slug)),
    render: ({ slug, onOpenItem }) => <QuestHoverCard questSlug={slug} onOpenItem={onOpenItem} />,
  },
  adventurePack: sourceCard,
  questChain: sourceCard,
  saga: sourceCard,
  craftingSystem: sourceCard,
  vendor: sourceCard,
  event: sourceCard,
  socket: {
    request: ({ slug }) => ({
      prefetch: () => Promise.resolve(),
      isReady: (client) =>
        Boolean(
          client
            .getQueryData(socketTypesQueryOptions().queryKey)
            ?.some((socket) => socket.slug === slug),
        ),
    }),
    render: ({ slug }) => <SocketHoverCard detailSlug={slug} />,
  },
  hint: {
    request: () => null,
    render: ({ name, wikiUrl }) => (
      <span className="resources-source-hint">
        <strong>{name}</strong>
        <WikiLinkIcon href={wikiUrl ?? undefined} pageName={name} />
      </span>
    ),
  },
}

export function referenceHoverCard<Kind extends CardKind>(
  client: QueryClient,
  reference: CardReference<Kind>,
  {
    delayMs = NESTED_CARD_OPEN_DELAY_MS,
    nearbySlugs,
  }: { delayMs?: number; nearbySlugs?: () => Slug[] } = {},
): HoverCard {
  const kind: Kind = reference.kind
  const declaration = REFERENCE_CARDS[kind]
  const request = declaration.request(reference)
  return createHoverCard({
    kind,
    delayMs,
    render: () => declaration.render(reference),
    prefetch: request ? () => request.prefetch(client, nearbySlugs) : undefined,
    isReady: request ? () => request.isReady(client) : undefined,
  })
}

export function sourceNameCard(
  { kind, slug, name, wikiUrl }: Pick<ItemSource, 'kind' | 'slug' | 'name' | 'wikiUrl'>,
  onOpenItem?: OpenItem,
): CardReference<SourceDetailKind | 'hint'> {
  return kind === 'challengePack' || kind === 'starter' || slug === null
    ? { kind: 'hint', name, wikiUrl }
    : { kind, slug, name, onOpenItem }
}

export function nameHoverCard(client: QueryClient, card: NameCard): HoverCard | null {
  return 'cardless' in card ? null : referenceHoverCard(client, card)
}
