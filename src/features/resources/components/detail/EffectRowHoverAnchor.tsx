import { SearchText } from '../../../../components'
import type { JSX } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { effectRowHoverCard } from './effectRowHoverCard'
import type { EffectRow } from './effectRows'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'

export function EffectRowHoverAnchor({ row }: { row: EffectRow }): JSX.Element {
  const card = effectRowHoverCard(row, useQueryClient())
  return card ? (
    <ResourceHoverAnchor card={card} hasInlineText>
      {row.name}
    </ResourceHoverAnchor>
  ) : (
    <SearchText text={row.name} />
  )
}
