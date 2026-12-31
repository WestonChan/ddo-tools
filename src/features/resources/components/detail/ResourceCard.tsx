import type { JSX } from 'react'
import { StructuredDetailCard } from '../../../../components'
import type { Slug, ApiQueryParameters } from '../../../../lib/api'
import type { ItemMatch } from '../../queries/items'
import type { CardReference } from './cardReferences'
import { useReferenceDefinition, type ResourceKind } from './referenceCards'
import { useOpenItemFromCard, type OpenItem } from './useOpenItemFromCard'
import { SocketPicksContext } from '../../contexts/SocketPicksContext'
import { EMPTY_SOCKET_PICKS_INPUT, type SocketPicksInput } from './socketPicks'
import { itemDetailKind, useItemDetailDefinition, type ItemDetailCardProps } from './ItemDetailCard'
import { useBonusDetailDefinition, type BonusDetailCardProps } from './BonusDetailCard'
import { useSocketDefinition } from './SocketHoverCard'
import {
  itemListDefinition,
  itemRuleDefinition,
  type ItemListCardProps,
  type ItemRuleCardProps,
} from './ItemAcceptanceCards'
import {
  useItemCard,
  useQuestDetailDefinition,
  useAugmentDetailDefinition,
  useSetDetailDefinition,
  useSourceDetailDefinition,
  type SourceDetailCardProps,
} from './ResourceHoverCards'

export function ReferencePaneCard({
  reference,
}: {
  reference: CardReference<ResourceKind>
}): JSX.Element | null {
  const definition = useReferenceDefinition(reference)
  return definition && <StructuredDetailCard variant="pane" {...definition} />
}

export function ReferenceHoverCard({
  reference,
}: {
  reference: CardReference<ResourceKind>
}): JSX.Element | null {
  const definition = useReferenceDefinition(reference)
  return definition && <StructuredDetailCard variant="hover" {...definition} />
}

export function ItemDetailCard(props: ItemDetailCardProps): JSX.Element {
  const definition = useItemDetailDefinition(props)
  return (
    <div
      className={`resources-detail-body${props.item && itemDetailKind(props.item) === 'weapon' ? ' resources-detail-body--weapon' : ''}`}
    >
      <SocketPicksContext value={props.socketPicks ?? EMPTY_SOCKET_PICKS_INPUT}>
        <StructuredDetailCard variant="pane" {...definition} />
      </SocketPicksContext>
    </div>
  )
}

export function ItemHoverCard(
  props: Omit<ItemDetailCardProps, 'socketPicks'> & {
    socketPicks?: Extract<SocketPicksInput, { kind: 'readonly' }>
  },
): JSX.Element {
  const definition = useItemDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

export function BonusDetailCard(props: BonusDetailCardProps): JSX.Element {
  const definition = useBonusDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function BonusHoverCard(props: BonusDetailCardProps): JSX.Element {
  const definition = useBonusDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

export function SocketHoverCard({ detailSlug }: { detailSlug: Slug }): JSX.Element | null {
  const definition = useSocketDefinition(detailSlug)
  return definition && <StructuredDetailCard variant="hover" {...definition} />
}

export function ItemRuleDetailCard(props: ItemRuleCardProps): JSX.Element {
  const definition = itemRuleDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function ItemRuleHoverCard(props: ItemRuleCardProps): JSX.Element {
  const definition = itemRuleDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

export function ItemListDetailCard(props: ItemListCardProps): JSX.Element {
  const definition = itemListDefinition(props, useOpenItemFromCard(props.onOpenItem))
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function ItemListHoverCard(props: ItemListCardProps): JSX.Element {
  const definition = itemListDefinition(props, useOpenItemFromCard(props.onOpenItem))
  return <StructuredDetailCard variant="hover" {...definition} />
}

export function SetDetailCard(props: { setSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useSetDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function SetHoverCard(props: { setSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useSetDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

export function SourceDetailCard(props: SourceDetailCardProps): JSX.Element {
  const definition = useSourceDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function SourceHoverCard(props: SourceDetailCardProps): JSX.Element {
  const definition = useSourceDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

export function QuestDetailCard(props: { questSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useQuestDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function QuestHoverCard(props: { questSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useQuestDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

export function AugmentDetailCard({ augmentSlug }: { augmentSlug: Slug }): JSX.Element {
  const definition = useAugmentDetailDefinition(augmentSlug)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function AugmentHoverCard({ augmentSlug }: { augmentSlug: Slug }): JSX.Element {
  const definition = useAugmentDetailDefinition(augmentSlug)
  return <StructuredDetailCard variant="hover" {...definition} />
}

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
  const definition = useItemCard({
    kind: 'item',
    slug: itemSlug,
    itemMatch,
    matchParameters,
    onOpenItem,
  })
  return <StructuredDetailCard variant="hover" {...definition} />
}
