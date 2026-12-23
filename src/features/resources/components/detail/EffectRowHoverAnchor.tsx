import type { JSX } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useHoverCard, type HoverCardOptions } from '../../../../components'
import { effectRowHoverCard } from './effectRowHoverCard'
import type { EffectRow } from './effectRows'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'

export function EffectRowHoverAnchor({ row }: { row: EffectRow }): JSX.Element {
  const card = effectRowHoverCard(row, useQueryClient())
  return card ? <RowNameWithCard name={row.name} card={card} /> : <>{row.name}</>
}

function RowNameWithCard({ name, card }: { name: string; card: HoverCardOptions }): JSX.Element {
  return (
    <ResourceHoverAnchor anchor={useHoverCard(card)} hasInlineText>
      {name}
    </ResourceHoverAnchor>
  )
}
