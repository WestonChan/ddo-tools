import type { JSX, ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { SearchText } from '../../../../components'
import type { NameCard } from './cardReferences'
import { nameHoverCard } from './referenceCards'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'

export function ReferenceName({
  card,
  children,
  hasInlineText,
  onOpen,
}: {
  card: NameCard
  children: ReactNode
  hasInlineText: boolean
  onOpen?: () => void
}): JSX.Element {
  const hoverCard = nameHoverCard(useQueryClient(), card)
  return hoverCard ? (
    <ResourceHoverAnchor card={hoverCard} hasInlineText={hasInlineText} onOpen={onOpen}>
      {children}
    </ResourceHoverAnchor>
  ) : (
    <SearchText text={children} />
  )
}
