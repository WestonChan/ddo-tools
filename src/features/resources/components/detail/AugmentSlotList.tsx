import type { JSX, RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ApiErrorNotice,
  AugmentSlotButton,
  LedgerTable,
  NESTED_CARD_OPEN_DELAY_MS,
  type LedgerColumn,
} from '../../../../components'
import { AUGMENT_SYMBOL_BY_SLOT, augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import type { AugmentSummary, ItemAugmentSlot } from '../../queries/items'
import {
  augmentDetailQueryOptions,
  isDetailQueryReady,
  useFittingAugmentsBySlotLabel,
} from '../../queries/useItems'
import { AugmentHoverCard } from './ResourceHoverCards'
import { titleCasedSlotLabel } from './titleCasedSlotLabel'

interface AugmentSlotListProps {
  augmentSlots: ItemAugmentSlot[]
  expandedSlotSortOrder: number | null
  ledgerId: string
  onToggleSlot: (sortOrder: number) => void
  onClose: () => void
  expandedSocketButtonRef: RefObject<HTMLButtonElement | null>
}

const AUGMENT_COLUMNS: LedgerColumn<AugmentSummary>[] = [
  {
    key: 'name',
    label: 'Name',
    isFlexible: true,
    isPrimary: true,
    minWidth: 120,
    sortValue: (augment) => augment.name,
    render: (augment) => augment.name,
  },
  {
    key: 'ml',
    label: 'ML',
    width: 48,
    minWidth: 42,
    align: 'right',
    isMonospaced: true,
    defaultSortDirection: 'desc',
    sortValue: (augment) => augment.minimumLevel,
    render: (augment) => augment.minimumLevel ?? '—',
  },
  {
    key: 'slots',
    label: 'Slots',
    width: 126,
    minWidth: 90,
    sortValue: (augment) => augment.slots.join(', '),
    render: (augment) => augment.slots.map(titleCasedSlotLabel).join(' · '),
  },
]

export function AugmentSlotList({
  augmentSlots,
  expandedSlotSortOrder,
  ledgerId,
  onToggleSlot,
  onClose,
  expandedSocketButtonRef,
}: AugmentSlotListProps): JSX.Element {
  const slotsByPresentation: Record<'symbols' | 'words', ItemAugmentSlot[]> = {
    symbols: [],
    words: [],
  }
  for (const slot of augmentSlots) {
    const presentation = augmentSlotSymbol(slot.family, slot.label) ? 'symbols' : 'words'
    slotsByPresentation[presentation].push(slot)
  }
  const symbolOrder = Object.values(AUGMENT_SYMBOL_BY_SLOT)
  slotsByPresentation.symbols.sort((left, right) => {
    const leftOrder = symbolOrder.indexOf(augmentSlotSymbol(left.family, left.label)!)
    const rightOrder = symbolOrder.indexOf(augmentSlotSymbol(right.family, right.label)!)
    return (
      (leftOrder < 0 ? symbolOrder.length : leftOrder) -
      (rightOrder < 0 ? symbolOrder.length : rightOrder)
    )
  })
  return (
    <div
      className="resources-augment-slots"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || expandedSlotSortOrder === null || event.defaultPrevented)
          return
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }}
    >
      {Object.entries(slotsByPresentation)
        .filter(([, slots]) => slots.length > 0)
        .map(([presentation, slots]) => (
          <ul key={presentation} className="resources-augment-list">
            {slots.map((slot) => {
              const isExpanded = expandedSlotSortOrder === slot.sortOrder
              const displayedLabel = titleCasedSlotLabel(slot.label)
              return (
                <li key={slot.sortOrder} className="resources-augment-slot">
                  <AugmentSlotButton
                    family={slot.family}
                    label={slot.label}
                    name={displayedLabel}
                    ref={isExpanded ? expandedSocketButtonRef : undefined}
                    aria-expanded={isExpanded}
                    aria-controls={isExpanded ? ledgerId : undefined}
                    onClick={() => onToggleSlot(slot.sortOrder)}
                  />
                </li>
              )
            })}
          </ul>
        ))}
    </div>
  )
}

export function AugmentCandidateLedger({
  slot,
  ledgerId,
  onClose,
}: {
  slot: ItemAugmentSlot
  ledgerId: string
  onClose: () => void
}): JSX.Element {
  const queryClient = useQueryClient()
  const fittingAugmentsQuery = useFittingAugmentsBySlotLabel(slot.label)
  const fittingAugments = fittingAugmentsQuery.data ?? []
  const socketName = titleCasedSlotLabel(slot.label)
  return (
    <section
      id={ledgerId}
      className="resources-augment-candidates"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }}
    >
      <h3 className="section-label resources-augment-candidates__heading">
        {socketName} socket · {fittingAugments.length}{' '}
        {fittingAugments.length === 1 ? 'augment' : 'augments'}
      </h3>
      <LedgerTable
        columns={AUGMENT_COLUMNS}
        rowCount={fittingAugments.length}
        rowAt={(index) => fittingAugments[index]}
        rowKey={(augment) => augment.slug}
        onRowActivate={() => {}}
        isVirtualized={false}
        isDense
        label={`Augments that fit the ${socketName} slot`}
        emptyState={
          fittingAugmentsQuery.isPending ? (
            'Loading augments…'
          ) : fittingAugmentsQuery.error ? (
            <ApiErrorNotice
              error={fittingAugmentsQuery.error}
              path="/v1/augments"
              onRetry={() => void fittingAugmentsQuery.refetch()}
            />
          ) : (
            'No augments found'
          )
        }
        hoverCard={(augment) => ({
          kind: 'augment',
          delayMs: NESTED_CARD_OPEN_DELAY_MS,
          prefetch: () => queryClient.ensureQueryData(augmentDetailQueryOptions(augment.slug)),
          isReady: () => isDetailQueryReady(queryClient, augmentDetailQueryOptions(augment.slug)),
          render: () => <AugmentHoverCard augmentSlug={augment.slug} />,
        })}
      />
    </section>
  )
}
