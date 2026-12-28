import type { QueryClient } from '@tanstack/react-query'
import { createHoverCard, NESTED_CARD_OPEN_DELAY_MS, type HoverCard } from '../../../../components'
import type { EffectRow } from './effectRows'
import { augmentHoverCardOptions } from './augmentHoverCardOptions'
import { SetHoverCard } from './ResourceHoverCards'
import { BonusHoverCard } from './BonusDetailCard'
import {
  prefetchEffect,
  isEffectReady,
  isDetailQueryReady,
  setDetailQueryOptions,
} from '../../queries/useItems'

export function effectRowHoverCard(row: EffectRow, queryClient: QueryClient): HoverCard | null {
  const augmentSlug = row.socket?.augmentSlug
  if (augmentSlug) return augmentHoverCardOptions(queryClient, augmentSlug)
  return row.headingKind === 'set' || row.choicePart === 'set'
    ? createHoverCard({
        kind: 'set',
        delayMs: NESTED_CARD_OPEN_DELAY_MS,
        prefetch: () => queryClient.ensureQueryData(setDetailQueryOptions(row.setSlug!)),
        isReady: () => isDetailQueryReady(queryClient, setDetailQueryOptions(row.setSlug!)),
        render: () => <SetHoverCard setSlug={row.setSlug!} onOpenItem={row.onOpenItem} />,
      })
    : row.enhancement
      ? createHoverCard({
          kind: 'enchantment',
          delayMs: NESTED_CARD_OPEN_DELAY_MS,
          render: () => <BonusHoverCard enhancement={row.enhancement!} originName={row.itemName} />,
        })
      : row.effect
        ? createHoverCard({
            kind: 'enchantment',
            delayMs: NESTED_CARD_OPEN_DELAY_MS,
            prefetch: () => prefetchEffect(queryClient, row.effect!.slug),
            isReady: () => isEffectReady(queryClient, row.effect!.slug),
            render: () => (
              <BonusHoverCard
                effect={row.effect!}
                originName={row.itemName}
                modifiers={row.modifiers}
              />
            ),
          })
        : null
}
