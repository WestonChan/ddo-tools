import type { QueryClient } from '@tanstack/react-query'
import { NESTED_CARD_OPEN_DELAY_MS, type HoverCardOptions } from '../../../../components'
import type { EffectRow } from './effectRows'
import { SetHoverCard, AugmentHoverCard } from './ResourceHoverCards'
import { BonusHoverCard } from './BonusDetailCard'
import {
  augmentDetailQueryOptions,
  prefetchEffect,
  isEffectReady,
  isDetailQueryReady,
  setDetailQueryOptions,
} from '../../queries/useItems'

export function effectRowHoverCard(
  row: EffectRow,
  queryClient: QueryClient,
): HoverCardOptions | null {
  const augmentSlug = row.socket?.augmentSlug
  if (augmentSlug)
    return {
      kind: 'augment',
      delayMs: NESTED_CARD_OPEN_DELAY_MS,
      prefetch: () => queryClient.ensureQueryData(augmentDetailQueryOptions(augmentSlug)),
      isReady: () => isDetailQueryReady(queryClient, augmentDetailQueryOptions(augmentSlug)),
      render: () => <AugmentHoverCard augmentSlug={augmentSlug} />,
    }
  return row.headingKind === 'set' || row.choicePart === 'set'
    ? {
        kind: 'set',
        delayMs: NESTED_CARD_OPEN_DELAY_MS,
        prefetch: () => queryClient.ensureQueryData(setDetailQueryOptions(row.setSlug!)),
        isReady: () => isDetailQueryReady(queryClient, setDetailQueryOptions(row.setSlug!)),
        render: () => <SetHoverCard setSlug={row.setSlug!} onOpenItem={row.onOpenItem} />,
      }
    : row.enhancement
      ? {
          kind: 'enchantment',
          delayMs: NESTED_CARD_OPEN_DELAY_MS,
          render: () => <BonusHoverCard enhancement={row.enhancement!} originName={row.itemName} />,
        }
      : row.effect
        ? {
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
          }
        : null
}
