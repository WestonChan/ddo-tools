import type { QueryClient } from '@tanstack/react-query'
import { createHoverCard, NESTED_CARD_OPEN_DELAY_MS, type HoverCard } from '../../../../components'
import type { Slug } from '../../../../lib/api'
import { augmentDetailQueryOptions, isDetailQueryReady } from '../../queries/useItems'
import { AugmentHoverCard } from './ResourceHoverCards'

export function augmentHoverCardOptions(queryClient: QueryClient, slug: Slug): HoverCard {
  const query = augmentDetailQueryOptions(slug)
  return createHoverCard({
    kind: 'augment',
    delayMs: NESTED_CARD_OPEN_DELAY_MS,
    prefetch: () => queryClient.ensureQueryData(query),
    isReady: () => isDetailQueryReady(queryClient, query),
    render: () => <AugmentHoverCard augmentSlug={slug} />,
  })
}
