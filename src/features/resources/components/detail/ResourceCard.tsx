import { ReferenceName } from './ReferenceName'
import { countLabel } from './countLabel'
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

import type { ComponentType, ReactNode, JSX } from 'react'
import {
  StructuredDetailCard,
  type DetailCardDefinition,
  type DetailCardSectionContent,
  detailCardSection,
  SeparatedFacts,
  SearchText,
} from '../../../../components'
import { headerFacts, type CardFacts } from './cardFacts'
import { SHARED_VIEWS, CARD_SECTIONS, type CardSections, type SectionKey } from './cardSections'
import { CARD_KIND_LABELS } from './cardKindLabels'

import type { Note } from '../../queries/notes'
import { NoteBadges } from './NoteMarker'

type ResourceHeader = Pick<DetailCardDefinition, 'search' | 'wikiLink' | 'titleId'> & {
  name: string
  notes?: readonly Note[]
  facts: CardFacts
  sections: CardSections
  itemsHeading?: 'Any of these items' | 'Drops here' | 'Rewards' | 'Items'
  ruleHeading?: string
}
export type ResourceDefinition = ResourceHeader &
  (
    | {
        kind: 'item'
        category?: string
        slot?: string
        itemType?: string | null
        chips?: { isMinorArtifact?: boolean; isLegacy: boolean; isCraftable: boolean }
        paneActions?: ReactNode
        paneFooter?: ReactNode
        hasHiddenSource?: boolean
      }
    | { kind: Exclude<ResourceKind, 'item'> }
  )

function cardSections(card: ResourceDefinition): DetailCardSectionContent[] {
  const sections: DetailCardSectionContent[] = []
  for (const key of Object.keys(CARD_SECTIONS) as SectionKey[]) {
    const entries = card.sections[key]
    if (!entries?.length) continue
    const declaration = CARD_SECTIONS[key]
    if (key === 'vendor-offers') {
      const { view, briefEntryLimit } = CARD_SECTIONS[key]
      for (const { vendor, rows } of card.sections[key]!) {
        sections.push(
          detailCardSection({
            key,
            instanceKey: vendor.slug,
            heading: (
              <ReferenceName card={vendor} hasInlineText>
                {vendor.name}
              </ReferenceName>
            ),
            entries: rows,
            briefEntryLimit,
            ...SHARED_VIEWS[view],
          }),
        )
      }
      continue
    }
    if (key === 'cost-to-craft') {
      const [{ picks, lines }] = card.sections[key]!
      const pickSummary = countLabel(picks.length, 'pick')
      sections.push(
        detailCardSection({
          key,
          ...CARD_SECTIONS[key],
          entries: card.sections[key]!,
          foldSummary: {
            open: pickSummary,
            closed: (
              <SeparatedFacts facts={[pickSummary, countLabel(lines.length, 'ingredient')]} />
            ),
          },
        }),
      )
      continue
    }
    const heading =
      (key === 'items'
        ? card.itemsHeading
        : key === 'rule-conditions'
          ? card.ruleHeading
          : undefined) ?? ('heading' in declaration ? declaration.heading : undefined)
    const shouldShowAll = key === 'sources' && card.kind === 'item' && card.hasHiddenSource
    const view = ('view' in declaration ? SHARED_VIEWS[declaration.view] : declaration) as {
      FullView: ComponentType<{ entries: readonly unknown[] }>
      BriefView?: ComponentType<{ entries: readonly unknown[] }>
    }
    sections.push(
      detailCardSection({
        key,
        ...view,
        heading,
        entries,
        briefEntryLimit:
          !shouldShowAll && 'briefEntryLimit' in declaration
            ? declaration.briefEntryLimit
            : undefined,
      }),
    )
  }
  return sections
}
function kindWord(card: ResourceDefinition): ReactNode {
  if (card.kind === 'item') {
    if (card.itemType) return <SeparatedFacts facts={[card.slot, card.itemType]} />
    if (card.category?.trim()) return card.category
  }
  return CARD_KIND_LABELS[card.kind]
}
function resourceCard(card: ResourceDefinition): DetailCardDefinition {
  const item = card.kind === 'item' ? card : undefined
  const chips = item?.chips
  return {
    search: card.search,
    name: card.name,
    kicker: kindWord(card),
    wikiLink: card.wikiLink,
    titleId: card.titleId,
    facts: headerFacts(card.facts),
    sections: cardSections(card),
    badges: (
      <>
        <NoteBadges notes={card.notes ?? []} />
        {chips?.isMinorArtifact && (
          <span data-card-piece="chip" className="resources-chip">
            <SearchText text="Minor artifact" />
          </span>
        )}
        {chips?.isLegacy && (
          <span data-card-piece="chip" className="resources-chip" data-kind="legacy">
            <SearchText text="Legacy" />
          </span>
        )}
        {chips?.isCraftable && (
          <span data-card-piece="chip" className="resources-chip" data-kind="craftable">
            <SearchText text="Craftable" />
          </span>
        )}
      </>
    ),
    paneActions: item?.paneActions,
    paneFooter: item?.paneFooter,
  }
}

export function ReferencePaneCard({
  reference,
}: {
  reference: CardReference<ResourceKind>
}): JSX.Element | null {
  const definition = useReferenceDefinition(reference)
  return definition && <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
}

export function ReferenceHoverCard({
  reference,
}: {
  reference: CardReference<ResourceKind>
}): JSX.Element | null {
  const definition = useReferenceDefinition(reference)
  return definition && <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function ItemDetailCard(props: ItemDetailCardProps): JSX.Element {
  const definition = useItemDetailDefinition(props)
  return (
    <div
      className={`resources-detail-body${props.item && itemDetailKind(props.item) === 'weapon' ? ' resources-detail-body--weapon' : ''}`}
    >
      <SocketPicksContext value={props.socketPicks ?? EMPTY_SOCKET_PICKS_INPUT}>
        <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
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
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function BonusDetailCard(props: BonusDetailCardProps): JSX.Element {
  const definition = useBonusDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
}

export function BonusHoverCard(props: BonusDetailCardProps): JSX.Element {
  const definition = useBonusDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function SocketHoverCard({ detailSlug }: { detailSlug: Slug }): JSX.Element | null {
  const definition = useSocketDefinition(detailSlug)
  return definition && <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function ItemRuleDetailCard(props: ItemRuleCardProps): JSX.Element {
  const definition = itemRuleDefinition(props)
  return <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
}

export function ItemRuleHoverCard(props: ItemRuleCardProps): JSX.Element {
  const definition = itemRuleDefinition(props)
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function ItemListDetailCard(props: ItemListCardProps): JSX.Element {
  const definition = itemListDefinition(props, useOpenItemFromCard(props.onOpenItem))
  return <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
}

export function ItemListHoverCard(props: ItemListCardProps): JSX.Element {
  const definition = itemListDefinition(props, useOpenItemFromCard(props.onOpenItem))
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function SetDetailCard(props: { setSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useSetDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
}

export function SetHoverCard(props: { setSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useSetDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function SourceDetailCard(props: SourceDetailCardProps): JSX.Element {
  const definition = useSourceDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
}

export function SourceHoverCard(props: SourceDetailCardProps): JSX.Element {
  const definition = useSourceDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function QuestDetailCard(props: { questSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useQuestDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
}

export function QuestHoverCard(props: { questSlug: Slug; onOpenItem?: OpenItem }): JSX.Element {
  const definition = useQuestDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}

export function AugmentDetailCard({ augmentSlug }: { augmentSlug: Slug }): JSX.Element {
  const definition = useAugmentDetailDefinition(augmentSlug)
  return <StructuredDetailCard variant="pane" {...resourceCard(definition)} />
}

export function AugmentHoverCard({ augmentSlug }: { augmentSlug: Slug }): JSX.Element {
  const definition = useAugmentDetailDefinition(augmentSlug)
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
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
  return <StructuredDetailCard variant="hover" {...resourceCard(definition)} />
}
