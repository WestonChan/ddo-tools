import type { ReactNode } from 'react'
import type { QueryClient, FetchQueryOptions, QueryKey } from '@tanstack/react-query'
import {
  createHoverCard,
  NESTED_CARD_OPEN_DELAY_MS,
  WikiLinkIcon,
  type HoverCard,
  type DetailCardDefinition,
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
import { ReferenceHoverCard } from './ResourceCard'
import { useOwnedItemDefinition } from './ItemAcceptanceCards'
import {
  useItemCard,
  useSourceCard,
  useQuestDetailDefinition,
  useAugmentDetailDefinition,
  useSetDetailDefinition,
} from './ResourceHoverCards'
import { useBonusDetailDefinition } from './BonusDetailCard'
import { useSocketDefinition } from './SocketHoverCard'

export type ResourceKind = Exclude<CardKind, 'hint'>
interface CardRequest {
  prefetch: (client: QueryClient, nearbySlugs?: () => Slug[]) => Promise<unknown>
  isReady: (client: QueryClient) => boolean
}
interface ReferenceCard<Kind extends CardKind> {
  request: (identity: CardIdentity<Kind>) => CardRequest | null
}
interface ResourceDeclaration<Kind extends ResourceKind> extends ReferenceCard<Kind> {
  useCard: (reference: CardReference<Kind>) => DetailCardDefinition | null
}
function detailRequest<Detail, Key extends QueryKey>(
  query: () => FetchQueryOptions<Detail, Error, Detail, Key>,
): CardRequest {
  return {
    prefetch: (client) => client.ensureQueryData(query()),
    isReady: (client) => isDetailQueryReady(client, query()),
  }
}

const sourceCard: ResourceDeclaration<SourceDetailKind> = {
  request: ({ kind, slug }) => detailRequest(() => sourceDetailQueryOptions(kind, slug)),
  useCard: (reference) => useSourceCard(reference),
}
const definitionCard: ResourceDeclaration<'itemList' | 'itemRule'> = {
  request: ({ owner }) => detailRequest(() => sourceDetailQueryOptions(owner.kind, owner.slug)),
  useCard: (reference) => useOwnedItemDefinition(reference),
}

export const REFERENCE_CARDS: { [Kind in ResourceKind]: ResourceDeclaration<Kind> } & {
  hint: ReferenceCard<'hint'> & { render: (reference: CardReference<'hint'>) => ReactNode }
} = {
  item: {
    request: ({ slug }) => ({
      prefetch: (client, nearby) =>
        nearby ? prefetchItemCard(client, slug, nearby()) : prefetchItemCard(client, slug),
      isReady: (client) => isItemCardReady(client, slug),
    }),
    useCard: (reference) => useItemCard(reference),
  },
  itemList: definitionCard,
  itemRule: definitionCard,
  augment: {
    request: ({ slug }) => detailRequest(() => augmentDetailQueryOptions(slug)),
    useCard: ({ slug }) => useAugmentDetailDefinition(slug),
  },
  enchantment: {
    request: (identity) => {
      if (identity.enhancement) return null
      const slug = identity.effect ? identity.effect.slug : identity.slug
      return {
        prefetch: (client, nearby) =>
          nearby ? prefetchEffect(client, slug, nearby()) : prefetchEffect(client, slug),
        isReady: (client) => isEffectReady(client, slug),
      }
    },
    useCard: (reference) =>
      useBonusDetailDefinition(
        reference.slug !== undefined
          ? {
              detailSlug: reference.slug,
              matchedAlias: reference.matchedAlias,
              bonusType: reference.bonusType,
            }
          : reference,
      ),
  },
  set: {
    request: ({ slug }) => detailRequest(() => setDetailQueryOptions(slug)),
    useCard: ({ slug, onOpenItem }) => useSetDetailDefinition({ setSlug: slug, onOpenItem }),
  },
  quest: {
    request: ({ slug }) => detailRequest(() => questDetailQueryOptions(slug)),
    useCard: ({ slug, onOpenItem }) => useQuestDetailDefinition({ questSlug: slug, onOpenItem }),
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
    useCard: ({ slug }) => useSocketDefinition(slug),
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

export function useReferenceDefinition<Kind extends ResourceKind>(
  reference: CardReference<Kind>,
): DetailCardDefinition | null {
  const kind: Kind = reference.kind
  const resources: { [Key in ResourceKind]: ResourceDeclaration<Key> } = REFERENCE_CARDS
  const { useCard } = resources[kind]
  return useCard(reference)
}

function cardRequest<Kind extends CardKind>(reference: CardReference<Kind>): CardRequest | null {
  const requests: { [Key in CardKind]: ReferenceCard<Key> } = REFERENCE_CARDS
  const kind: Kind = reference.kind
  return requests[kind].request(reference)
}

export function referenceHoverCard(
  client: QueryClient,
  reference: CardReference,
  {
    delayMs = NESTED_CARD_OPEN_DELAY_MS,
    nearbySlugs,
  }: { delayMs?: number; nearbySlugs?: () => Slug[] } = {},
): HoverCard {
  const { kind } = reference
  const request = cardRequest(reference)
  return createHoverCard({
    kind,
    delayMs,
    render: () =>
      reference.kind === 'hint' ? (
        REFERENCE_CARDS.hint.render(reference)
      ) : (
        <ReferenceHoverCard key={kind} reference={reference} />
      ),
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
