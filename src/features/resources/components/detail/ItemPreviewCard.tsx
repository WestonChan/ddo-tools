import type { JSX } from 'react'
import { useSocketPreview } from '../../hooks/useSocketPreview'
import { ItemDetailCard } from './ResourceCard'
import type { ItemDetailCardProps } from './ItemDetailCard'

export function ItemPreviewCard(props: Omit<ItemDetailCardProps, 'socketPicks'>): JSX.Element {
  const socketPicks = useSocketPreview()
  return <ItemDetailCard {...props} socketPicks={socketPicks} />
}
